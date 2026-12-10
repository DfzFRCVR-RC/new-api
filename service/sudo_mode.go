package service

import (
	"errors"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/golang-jwt/jwt/v5"
)

// SudoTokenTTL 是管理员 sudo 模式的免验证时长。
const SudoTokenTTL = 5 * time.Minute

const sudoTokenUse = "sudo_mode"

var (
	ErrSudoTokenInvalid = errors.New("sudo token is invalid")
	ErrSudoTokenExpired = errors.New("sudo token has expired")
	ErrSudoNotAllowed   = errors.New("sudo mode requires an administrator account")
)

type sudoClaims struct {
	TokenUse        string `json:"token_use"`
	SessionID       string `json:"sid"`
	UserAuthVersion int64  `json:"uv"`
	SessionVersion  int64  `json:"sv"`
	jwt.RegisteredClaims
}

// sudoRevocations 记录被手动关闭或提前失效的 sudo 令牌 ID。
// 关闭页面时的会话变化由 claims 里的 sid 校验兜住，这里只处理"立即退出"。
type sudoRevocationStore struct {
	mu   sync.Mutex
	ids  map[string]time.Time
	last time.Time
}

func (s *sudoRevocationStore) sweep(now time.Time) {
	if now.Sub(s.last) < time.Minute {
		return
	}
	s.last = now
	for id, until := range s.ids {
		if now.After(until) {
			delete(s.ids, id)
		}
	}
}

var sudoRevocations = &sudoRevocationStore{ids: make(map[string]time.Time), last: time.Now()}

// IssueSudoToken 在密码验证通过后签发 sudo 令牌。
func IssueSudoToken(identity AuthIdentity) (string, int64, error) {
	if identity.UserID <= 0 || identity.SessionID == "" || identity.UserAuthVersion <= 0 || identity.SessionVersion <= 0 {
		return "", 0, ErrAuthTokenInvalid
	}
	now := time.Now()
	expiresAt := now.Add(SudoTokenTTL).Truncate(time.Second)
	claims := sudoClaims{
		TokenUse:        sudoTokenUse,
		SessionID:       identity.SessionID,
		UserAuthVersion: identity.UserAuthVersion,
		SessionVersion:  identity.SessionVersion,
		RegisteredClaims: jwt.RegisteredClaims{
			Issuer:    authTokenIssuer,
			Subject:   strconv.Itoa(identity.UserID),
			Audience:  jwt.ClaimStrings{authTokenAudience},
			ExpiresAt: jwt.NewNumericDate(expiresAt),
			NotBefore: jwt.NewNumericDate(now.Add(-5 * time.Second)),
			IssuedAt:  jwt.NewNumericDate(now),
			ID:        "sudo_" + common.GetRandomString(16),
		},
	}
	signed, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(authSigningKey(sudoTokenUse))
	if err != nil {
		return "", 0, err
	}
	return signed, expiresAt.Unix(), nil
}

// ParseSudoToken 校验 sudo 令牌与当前身份是否一致。
func ParseSudoToken(raw string, identity AuthIdentity) (*sudoClaims, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil, ErrSudoTokenInvalid
	}
	claims := &sudoClaims{}
	parsed, err := jwt.ParseWithClaims(raw, claims, func(token *jwt.Token) (any, error) {
		if token.Method.Alg() != jwt.SigningMethodHS256.Alg() {
			return nil, ErrSudoTokenInvalid
		}
		return authSigningKey(sudoTokenUse), nil
	}, jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}), jwt.WithIssuer(authTokenIssuer),
		jwt.WithAudience(authTokenAudience), jwt.WithExpirationRequired(), jwt.WithIssuedAt(), jwt.WithLeeway(5*time.Second))
	if err != nil {
		if errors.Is(err, jwt.ErrTokenExpired) {
			return nil, ErrSudoTokenExpired
		}
		return nil, ErrSudoTokenInvalid
	}
	if !parsed.Valid || claims.TokenUse != sudoTokenUse || claims.ID == "" {
		return nil, ErrSudoTokenInvalid
	}
	userID, err := strconv.Atoi(claims.Subject)
	if err != nil || userID != identity.UserID || claims.SessionID != identity.SessionID ||
		claims.UserAuthVersion != identity.UserAuthVersion || claims.SessionVersion != identity.SessionVersion {
		return nil, ErrSudoTokenInvalid
	}
	now := time.Now()
	sudoRevocations.mu.Lock()
	sudoRevocations.sweep(now)
	_, revoked := sudoRevocations.ids[claims.ID]
	sudoRevocations.mu.Unlock()
	if revoked {
		return nil, ErrSudoTokenInvalid
	}
	return claims, nil
}

// RevokeSudoToken 让当前 sudo 令牌立即失效（关闭 sudo 模式时调用）。
func RevokeSudoToken(identity AuthIdentity, raw string) {
	claims, err := ParseSudoToken(raw, identity)
	if err != nil {
		return
	}
	until := time.Now().Add(SudoTokenTTL)
	if claims.ExpiresAt != nil {
		until = claims.ExpiresAt.Time
	}
	sudoRevocations.mu.Lock()
	sudoRevocations.ids[claims.ID] = until
	sudoRevocations.mu.Unlock()
}

// VerifySudoUnlockPassword 校验解锁 sudo 模式时提交的密码。
func VerifySudoUnlockPassword(identity AuthIdentity, plain, encrypted, keyID string) error {
	password := plain
	if common.PasswordLoginEncryptionEnabled {
		decrypted, err := common.DecryptPassword(encrypted, keyID)
		if err != nil {
			return ErrVerificationFailed
		}
		password = decrypted
	}
	if password == "" {
		return ErrVerificationFailed
	}
	user, err := model.GetUserById(identity.UserID, true)
	if err != nil {
		return err
	}
	if user.Password == "" || !common.ValidatePasswordAndHash(password, user.Password) {
		return ErrVerificationFailed
	}
	if user.Role < common.RoleAdminUser {
		return ErrSudoNotAllowed
	}
	return nil
}
