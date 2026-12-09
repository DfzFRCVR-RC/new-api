package controller

import (
	"fmt"
	"net/http"
	"sync"
	"time"

	"strings"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

// 简易限流器：key -> 上次发送时间
var usernameNotifyLimiter = &simpleRateLimiter{
	last:  make(map[string]time.Time),
	ttl:   24 * time.Hour,
}

type simpleRateLimiter struct {
	mu   sync.Mutex
	last map[string]time.Time
	ttl  time.Duration
}

func (r *simpleRateLimiter) Allow(key string) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	now := time.Now()
	if t, ok := r.last[key]; ok && now.Sub(t) < r.ttl {
		return false
	}
	r.last[key] = now
	return true
}

// validateUsername 校验用户名格式
func validateUsername(name string) string {
	cfg := system_setting.GetUsernameSettings()
	name = strings.TrimSpace(name)
	if name == "" {
		return "用户名不能为空"
	}
	n := utf8.RuneCountInString(name)
	minLen := cfg.MinLength
	if minLen <= 0 {
		minLen = 3
	}
	maxLen := cfg.MaxLength
	if maxLen <= 0 {
		maxLen = 20
	}
	if n < minLen {
		return "用户名太短"
	}
	if n > maxLen {
		return "用户名太长"
	}
	for _, r := range name {
		if !(r == '_' || r == '-' || r == '.' ||
			(r >= '0' && r <= '9') ||
			(r >= 'a' && r <= 'z') ||
			(r >= 'A' && r <= 'Z') ||
			(r >= 0x4e00 && r <= 0x9fa5)) {
			return "用户名只能包含字母、数字、中文、下划线、点和短横线"
		}
	}
	return ""
}

type usernameApplyRequest struct {
	NewUsername string `json:"new_username"`
	Reason      string `json:"reason"`
}

// ApplyUsernameChange 用户提交改名申请
func ApplyUsernameChange(c *gin.Context) {
	cfg := system_setting.GetUsernameSettings()
	if !cfg.AllowUserApply {
		common.ApiErrorT(c, "管理员已关闭改名申请")
		return
	}

	var req usernameApplyRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}

	newName := strings.TrimSpace(req.NewUsername)
	if msg := validateUsername(newName); msg != "" {
		common.ApiErrorT(c, msg)
		return
	}

	userId := c.GetInt("id")

	// 不能和当前用户名相同
	user, err := model.GetUserById(userId, false)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if strings.EqualFold(user.Username, newName) {
		common.ApiErrorT(c, "新用户名与当前用户名相同")
		return
	}

	// 是否有待审批申请
	pending, err := model.HasPendingUsernameRequest(userId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if pending {
		common.ApiErrorT(c, "你已有一条待审批的申请，请等待处理")
		return
	}

	// 用户名是否被占用（含已删除用户，防止混淆）
	exists, err := model.CheckUserExistOrDeleted(newName, "")
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if exists {
		common.ApiErrorT(c, "该用户名已被占用")
		return
	}

	reqRow := &model.UsernameRequest{
		UserId:      userId,
		OldUsername: user.Username,
		NewUsername: newName,
		Reason:      strings.TrimSpace(req.Reason),
		Status:      model.UsernameRequestPending,
	}
	if err := model.CreateUsernameRequest(reqRow); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccessT(c, "申请已提交", gin.H{"id": reqRow.Id})
}

// GetMyUsernameRequest 查自己的申请状态
func GetMyUsernameRequest(c *gin.Context) {
	userId := c.GetInt("id")
	cfg := system_setting.GetUsernameSettings()

	// 取待审批的申请（如果有）
	var pendingId int
	var pendingNewName string
	var row model.UsernameRequest
	if err := model.DB.Where("user_id = ? AND status = ?", userId, model.UsernameRequestPending).
		Order("created_at desc").First(&row).Error; err == nil {
		pendingId = row.Id
		pendingNewName = row.NewUsername
	}

	common.ApiSuccess(c, gin.H{
		"pending":              pendingId > 0,
		"pending_id":           pendingId,
		"pending_new_name":     pendingNewName,
		"allow_user_apply":     cfg.AllowUserApply,
		"allow_user_withdraw":  cfg.AllowUserWithdraw,
		"min_length":           cfg.MinLength,
		"max_length":           cfg.MaxLength,
	})
}

// ListUsernameRequests 管理员：列出待审批申请
func ListUsernameRequests(c *gin.Context) {
	list, err := model.GetPendingUsernameRequests()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, list)
}

type reviewUsernameRequest struct {
	Id         int    `json:"id"`
	Approve    bool   `json:"approve"`
	ReviewNote string `json:"review_note"`
}

// ReviewUsernameRequest 管理员：审批申请
func ReviewUsernameRequest(c *gin.Context) {
	var req reviewUsernameRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}

	row, err := model.GetUsernameRequestById(req.Id)
	if err != nil {
		common.ApiErrorT(c, "申请不存在")
		return
	}
	if row.Status != model.UsernameRequestPending {
		common.ApiErrorT(c, "该申请已处理")
		return
	}

	reviewerId := c.GetInt("id")

	if req.Approve {
		// 再次校验唯一性（期间可能被抢注）
		exists, err := model.CheckUserExistOrDeleted(row.NewUsername, "")
		if err != nil {
			common.ApiError(c, err)
			return
		}
		if exists {
			row.Status = model.UsernameRequestRejected
			row.ReviewerId = reviewerId
			row.ReviewNote = "用户名已被占用"
			_ = model.UpdateUsernameRequest(row)
			common.ApiErrorT(c, "该用户名已被占用，已自动拒绝")
			return
		}
		if err := model.ChangeUsername(row.UserId, row.NewUsername); err != nil {
			common.ApiError(c, err)
			return
		}
		row.Status = model.UsernameRequestApproved
	} else {
		row.Status = model.UsernameRequestRejected
	}

	row.ReviewerId = reviewerId
	row.ReviewNote = strings.TrimSpace(req.ReviewNote)
	if err := model.UpdateUsernameRequest(row); err != nil {
		common.ApiError(c, err)
		return
	}

	// 通知用户（邮件）—— 受开关与限流保护
	if cfg := system_setting.GetUsernameSettings(); cfg.NotifyOnReview {
		if target, err := model.GetUserById(row.UserId, false); err == nil && target.Email != "" {
			// 限流：同一用户 24 小时内最多 1 封审批邮件
			if usernameNotifyLimiter.Allow(fmt.Sprintf("user:%d", row.UserId)) {
				go func() {
					var subject, body string
					if row.Status == model.UsernameRequestApproved {
						subject = "用户名修改申请已通过"
						body = "你好 " + target.Username + "：\n\n你申请将用户名改为「" + row.NewUsername + "」已通过，现在已生效。\n\n如非本人操作，请立即联系管理员。"
					} else {
						subject = "用户名修改申请被拒绝"
						body = "你好 " + target.Username + "：\n\n你申请将用户名改为「" + row.NewUsername + "」被拒绝。\n"
						if row.ReviewNote != "" {
							body += "\n拒绝理由：" + row.ReviewNote + "\n"
						}
						body += "\n如有疑问请联系管理员。"
					}
					_ = common.SendEmail(subject, target.Email, body)
				}()
			}
		}
	}

	common.ApiSuccessT(c, "已处理", nil)
}

type adminChangeUsernameRequest struct {
	UserId      int    `json:"user_id"`
	NewUsername string `json:"new_username"`
}

// AdminChangeUsername 管理员：直接改用户名
func AdminChangeUsername(c *gin.Context) {
	cfg := system_setting.GetUsernameSettings()
	if !cfg.AllowAdminDirect {
		common.ApiErrorT(c, "管理员直接改名已关闭")
		return
	}

	var req adminChangeUsernameRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if req.UserId <= 0 {
		common.ApiErrorT(c, "用户不存在")
		return
	}
	newName := strings.TrimSpace(req.NewUsername)
	if msg := validateUsername(newName); msg != "" {
		common.ApiErrorT(c, msg)
		return
	}
	if _, err := model.GetUserById(req.UserId, false); err != nil {
		common.ApiErrorT(c, "用户不存在")
		return
	}
	if err := model.ChangeUsername(req.UserId, newName); err != nil {
		common.ApiError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "用户名已修改"})
}

type adminSetAvatarRequest struct {
	UserId int    `json:"user_id"`
	Avatar string `json:"avatar"`
}

// AdminSetUserAvatar 管理员：直接设置/清除某个用户的头像（绕过全局开关与分组限制）
func AdminSetUserAvatar(c *gin.Context) {
	var req adminSetAvatarRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if req.UserId <= 0 {
		common.ApiErrorT(c, "用户不存在")
		return
	}
	u, err := model.GetUserById(req.UserId, false)
	if err != nil {
		common.ApiErrorT(c, "用户不存在")
		return
	}
	avatar := strings.TrimSpace(req.Avatar)
	if avatar != "" {
		lower := strings.ToLower(avatar)
		if !strings.HasPrefix(lower, "http://") && !strings.HasPrefix(lower, "https://") {
			common.ApiErrorT(c, "头像必须是 http(s) 链接")
			return
		}
		if len(avatar) > 2048 {
			common.ApiErrorT(c, "头像链接过长")
			return
		}
	}
	settings := u.GetSetting()
	settings.Avatar = avatar
	if err := model.UpdateUserSetting(u.Id, settings); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccessT(c, "已更新", nil)
}

// WithdrawUsernameRequest 用户撤回自己待审批的申请
func WithdrawUsernameRequest(c *gin.Context) {
	cfg := system_setting.GetUsernameSettings()
	if !cfg.AllowUserWithdraw {
		common.ApiErrorT(c, "管理员已关闭撤回功能")
		return
	}
	userId := c.GetInt("id")
	var req struct {
		Id int `json:"id"`
	}
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	row, err := model.GetUsernameRequestById(req.Id)
	if err != nil {
		common.ApiErrorT(c, "申请不存在")
		return
	}
	if row.UserId != userId {
		common.ApiErrorT(c, "无权操作该申请")
		return
	}
	if row.Status != model.UsernameRequestPending {
		common.ApiErrorT(c, "该申请已处理，无法撤回")
		return
	}
	row.Status = model.UsernameRequestRejected
	row.ReviewNote = "用户主动撤回"
	if err := model.UpdateUsernameRequest(row); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccessT(c, "已撤回", nil)
}
