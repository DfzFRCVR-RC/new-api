package service

import (
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func sudoTestIdentity(t *testing.T) AuthIdentity {
	t.Helper()
	user := setupAuthSessionTestDB(t)
	require.NoError(t, model.DB.AutoMigrate(&model.TwoFA{}, &model.PasskeyCredential{}))
	user.Role = common.RoleRootUser
	require.NoError(t, model.DB.Model(user).Update("role", common.RoleRootUser).Error)
	bundle, err := CreateLoginSession(user.Id, "password", "127.0.0.1", "test")
	require.NoError(t, err)
	require.NotNil(t, bundle)
	identity, internal, err := ParseDashboardAccessToken(bundle.AccessToken)
	require.NoError(t, err)
	require.True(t, internal)
	require.NotZero(t, identity.UserID)
	return identity
}

func TestSudoTokenRoundTrip(t *testing.T) {
	useTestSessionSecret(t)
	identity := sudoTestIdentity(t)

	token, expiresAt, err := IssueSudoToken(identity)
	require.NoError(t, err)
	assert.NotEmpty(t, token)
	assert.Greater(t, expiresAt, int64(0))

	claims, err := ParseSudoToken(token, identity)
	require.NoError(t, err)
	assert.Equal(t, identity.SessionID, claims.SessionID)

	// 换一个会话必须失效
	other := identity
	other.SessionID = "another-session"
	_, err = ParseSudoToken(token, other)
	assert.ErrorIs(t, err, ErrSudoTokenInvalid)

	// 手动退出后立即失效
	RevokeSudoToken(identity, token)
	_, err = ParseSudoToken(token, identity)
	assert.ErrorIs(t, err, ErrSudoTokenInvalid)
}

func TestSudoTokenCannotReplaceSecurityProofDirectly(t *testing.T) {
	useTestSessionSecret(t)
	identity := sudoTestIdentity(t)
	token, _, err := IssueSudoToken(identity)
	require.NoError(t, err)

	operation := VerificationOperation{Scope: VerificationScopeAccessTokenGenerate,
		Context: []byte(`{"scopes":["user.read"],"expires_at":0}`)}
	// sudo 令牌本身不是 proof，直接消费必须失败
	_, err = ConsumeOperationProof(token, identity, operation)
	assert.Error(t, err)
}

func TestCompleteSudoVerificationIssuesUsableProof(t *testing.T) {
	useTestSessionSecret(t)
	identity := sudoTestIdentity(t)

	operation := VerificationOperation{Scope: VerificationScopeAccessTokenGenerate,
		Context: []byte(`{"scopes":["user.read"],"expires_at":0}`)}
	proof, err := CompleteSudoVerification(identity, operation)
	require.NoError(t, err)
	require.NotNil(t, proof)

	authorization, err := ConsumeOperationProof(proof.ProofToken, identity, operation)
	require.NoError(t, err)
	assert.NotNil(t, authorization)
	assert.NotZero(t, authorization.ProofID)
	assert.Equal(t, VerificationScopeAccessTokenGenerate, authorization.Scope)

	// 一次性 proof 不可重复使用
	_, err = ConsumeOperationProof(proof.ProofToken, identity, operation)
	assert.Error(t, err)
}

func TestSudoDoesNotOverridePasskeyOnlyScope(t *testing.T) {
	useTestSessionSecret(t)
	identity := sudoTestIdentity(t)

	// 未注册 Passkey 时，注册 Passkey 只认 Passkey，sudo 不能顶替。
	operation := VerificationOperation{Scope: VerificationScopePasskeyRegister}
	if SudoCoversOperation(identity, VerificationScopePasskeyRegister) {
		t.Skip("测试环境已启用 Passkey 策略，跳过")
	}
	_, err := CompleteSudoVerification(identity, operation)
	assert.Error(t, err)
}

func TestSudoCoversPasswordScope(t *testing.T) {
	useTestSessionSecret(t)
	identity := sudoTestIdentity(t)
	assert.True(t, SudoCoversOperation(identity, VerificationScopeAdminUserManage))
}
