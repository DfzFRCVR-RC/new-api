package controller

import (
	"errors"
	"net/http"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
)

type sudoUnlockRequest struct {
	Password          string `json:"password"`
	PasswordEncrypted string `json:"password_encrypted"`
	EncryptionKeyID   string `json:"encryption_key_id"`
	SudoToken         string `json:"sudo_token"`
}

// SudoUnlock 验证管理员密码后签发 sudo 令牌，5 分钟内敏感操作免重复验证。
func SudoUnlock(c *gin.Context) {
	identity, ok := middleware.GetStepUpIdentity(c)
	if !ok {
		writeAccountStatusError(c, http.StatusUnauthorized, "The current sign-in method does not support security verification")
		return
	}
	var req sudoUnlockRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	switch err := service.VerifySudoUnlockPassword(identity, req.Password, req.PasswordEncrypted, req.EncryptionKeyID); {
	case err == nil:
	case errors.Is(err, service.ErrSudoNotAllowed):
		writeSecurityOperationError(c, err)
		return
	default:
		writeSecurityOperationError(c, service.ErrVerificationFailed)
		return
	}
	token, expiresAt, err := service.IssueSudoToken(identity)
	if err != nil {
		writeSecurityOperationError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"sudo_token": token, "expires_at": expiresAt, "ttl": int(service.SudoTokenTTL.Seconds())})
}

// SudoLock 立即退出 sudo 模式。
func SudoLock(c *gin.Context) {
	identity, ok := middleware.GetStepUpIdentity(c)
	if !ok {
		writeAccountStatusError(c, http.StatusUnauthorized, "The current sign-in method does not support security verification")
		return
	}
	var req sudoUnlockRequest
	_ = common.DecodeJson(c.Request.Body, &req)
	token := req.SudoToken
	if token == "" {
		token = c.GetHeader("X-Sudo-Token")
	}
	service.RevokeSudoToken(identity, token)
	common.ApiSuccessT(c, "已退出管理员模式", nil)
}

// SudoStatus 查询当前 sudo 令牌是否仍然有效。
func SudoStatus(c *gin.Context) {
	identity, ok := middleware.GetStepUpIdentity(c)
	if !ok {
		writeAccountStatusError(c, http.StatusUnauthorized, "The current sign-in method does not support security verification")
		return
	}
	claims, err := service.ParseSudoToken(c.GetHeader("X-Sudo-Token"), identity)
	if err != nil {
		common.ApiSuccess(c, gin.H{"active": false})
		return
	}
	data := gin.H{"active": true}
	if claims.ExpiresAt != nil {
		data["expires_at"] = claims.ExpiresAt.Unix()
	}
	common.ApiSuccess(c, data)
}
