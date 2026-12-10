package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type sudoTestEnv struct {
	router   *gin.Engine
	identity service.AuthIdentity
	token    string
}

func setupSudoMiddlewareTest(t *testing.T) *sudoTestEnv {
	t.Helper()
	setupDashboardAuthMiddlewareTest(t)
	gin.SetMode(gin.TestMode)
	require.NoError(t, model.DB.AutoMigrate(&model.TwoFA{}, &model.PasskeyCredential{}, &model.AuthFlow{}))

	user := &model.User{
		Username: "sudo-admin", Password: "$2a$10$invalid", Role: common.RoleRootUser,
		Status: common.UserStatusEnabled, Group: "default", AuthVersion: 1,
		AffCode: "sudo-aff",
	}
	require.NoError(t, model.DB.Create(user).Error)
	bundle, err := service.CreateLoginSession(user.Id, "password", "127.0.0.1", "sudo-test")
	require.NoError(t, err)
	identity, internal, err := service.ParseDashboardAccessToken(bundle.AccessToken)
	require.NoError(t, err)
	require.True(t, internal)

	router := gin.New()
	// 用 UserAuth 注入真实身份，再挂一个受 admin.user.manage 保护的端点
	router.POST("/manage", UserAuth(), AdminAuth(), func(c *gin.Context) {
		authorization := RequireSecurityProof(c, service.VerificationOperation{
			Scope:   service.VerificationScopeAdminUserManage,
			Context: mustContext(c.Request),
		})
		if authorization == nil {
			return
		}
		c.JSON(http.StatusOK, gin.H{"ok": true, "proof_id": authorization.ProofID})
	})
	return &sudoTestEnv{router: router, identity: identity, token: bundle.AccessToken}
}

func mustContext(_ *http.Request) []byte {
	return []byte(`{"user_id":7,"action":"disable"}`)
}

func (e *sudoTestEnv) call(t *testing.T, sudoToken string) *httptest.ResponseRecorder {
	t.Helper()
	request := httptest.NewRequest(http.MethodPost, "/manage", nil)
	request.Header.Set("Authorization", "Bearer "+e.token)
	if sudoToken != "" {
		request.Header.Set("X-Sudo-Token", sudoToken)
	}
	response := httptest.NewRecorder()
	e.router.ServeHTTP(response, request)
	return response
}

// 没有验证也没有 sudo 令牌时，敏感操作必须被拦住。
func TestAdminManageRequiresVerificationWithoutSudo(t *testing.T) {
	env := setupSudoMiddlewareTest(t)
	response := env.call(t, "")
	assert.Equal(t, http.StatusForbidden, response.Code)
	assert.Contains(t, response.Body.String(), "SECURITY_PROOF_REQUIRED")
}

// 带上有效的 sudo 令牌，同一个敏感操作直接放行。
func TestAdminManageAcceptsSudoToken(t *testing.T) {
	env := setupSudoMiddlewareTest(t)
	sudoToken, _, err := service.IssueSudoToken(env.identity)
	require.NoError(t, err)

	response := env.call(t, sudoToken)
	assert.Equal(t, http.StatusOK, response.Code, response.Body.String())
	assert.Contains(t, response.Body.String(), `"ok":true`)
}

// 退出 sudo 后令牌立即失效。
func TestRevokedSudoTokenIsRejected(t *testing.T) {
	env := setupSudoMiddlewareTest(t)
	sudoToken, _, err := service.IssueSudoToken(env.identity)
	require.NoError(t, err)
	service.RevokeSudoToken(env.identity, sudoToken)

	response := env.call(t, sudoToken)
	assert.Equal(t, http.StatusForbidden, response.Code)
}

// 伪造的 sudo 令牌无效。
func TestForgedSudoTokenIsRejected(t *testing.T) {
	env := setupSudoMiddlewareTest(t)
	response := env.call(t, "not-a-real-token")
	assert.Equal(t, http.StatusForbidden, response.Code)
}
