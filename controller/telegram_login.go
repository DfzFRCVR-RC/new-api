package controller

import (
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service/telegrambot"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

// 登录挑战：challenge -> 状态
type tgLoginChallenge struct {
	UserId    int
	Code      string
	ExpiresAt time.Time
	Confirmed bool
}

var (
	tgLoginStore   = make(map[string]*tgLoginChallenge)
	tgLoginStoreMu sync.Mutex
)

func init() {
	// 定期清理过期挑战
	go func() {
		ticker := time.NewTicker(5 * time.Minute)
		for range ticker.C {
			tgLoginStoreMu.Lock()
			now := time.Now()
			for k, v := range tgLoginStore {
				if now.After(v.ExpiresAt) {
					delete(tgLoginStore, k)
				}
			}
			tgLoginStoreMu.Unlock()
		}
	}()
}

type tgLoginStartRequest struct {
	Account string `json:"account"` // 用户名或邮箱
}

// TelegramBotLoginStart 发起 Telegram 机器人登录
func TelegramBotLoginStart(c *gin.Context) {
	cfg := system_setting.GetTelegramBotSettings()
	if !cfg.Enabled || !cfg.LoginEnabled {
		common.ApiErrorT(c, "Telegram 登录未开启")
		return
	}

	var req tgLoginStartRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}

	account := strings.TrimSpace(req.Account)
	if account == "" {
		common.ApiErrorT(c, "请输入用户名或邮箱")
		return
	}

	// 查用户
	var user model.User
	var err error
	if strings.Contains(account, "@") {
		err = model.DB.Where("email = ?", account).First(&user).Error
	} else {
		err = model.DB.Where("username = ?", account).First(&user).Error
	}
	if err != nil {
		common.ApiErrorT(c, "账号不存在")
		return
	}

	// 查是否绑定了机器人
	link, err := model.GetTelegramBotLinkByUserId(user.Id)
	if err != nil || link == nil {
		common.ApiErrorT(c, "该账号未绑定 Telegram 机器人")
		return
	}

	// 生成验证码
	code, err := randomDigits(6)
	if err != nil {
		common.ApiError(c, err)
		return
	}

	// 发给机器人
	bot := telegrambot.Get()
	if !bot.IsRunning() {
		common.ApiErrorT(c, "机器人未运行")
		return
	}
	if err := bot.SendToChat(link.TelegramId, fmt.Sprintf(
		"<b>登录验证码</b>\n<tg-spoiler><code>%s</code></tg-spoiler>\n点击验证码可显示，5 分钟内有效。如非本人操作请忽略。",
		code,
	)); err != nil {
		common.ApiErrorT(c, "验证码发送失败")
		return
	}

	// 存挑战
	challenge := fmt.Sprintf("tg-%d-%d", user.Id, time.Now().UnixNano())
	tgLoginStoreMu.Lock()
	tgLoginStore[challenge] = &tgLoginChallenge{
		UserId:    user.Id,
		Code:      code,
		ExpiresAt: time.Now().Add(5 * time.Minute),
	}
	tgLoginStoreMu.Unlock()

	common.ApiSuccess(c, gin.H{
		"challenge":  challenge,
		"expires_in": 300,
	})
}

type tgLoginVerifyRequest struct {
	Challenge string `json:"challenge"`
	Code      string `json:"code"`
}

// TelegramBotLoginVerify 校验验证码
func TelegramBotLoginVerify(c *gin.Context) {
	var req tgLoginVerifyRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}

	tgLoginStoreMu.Lock()
	ch, ok := tgLoginStore[req.Challenge]
	tgLoginStoreMu.Unlock()

	if !ok {
		common.ApiErrorT(c, "登录会话不存在")
		return
	}
	if time.Now().After(ch.ExpiresAt) {
		tgLoginStoreMu.Lock()
		delete(tgLoginStore, req.Challenge)
		tgLoginStoreMu.Unlock()
		common.ApiErrorT(c, "验证码已过期")
		return
	}
	if strings.TrimSpace(req.Code) != ch.Code {
		common.ApiErrorT(c, "验证码错误")
		return
	}

	// 标记已确认并清理
	tgLoginStoreMu.Lock()
	delete(tgLoginStore, req.Challenge)
	tgLoginStoreMu.Unlock()

	// 签发登录会话：Telegram 已验证过身份，跳过二次验证直接签发
	user, err := model.GetUserById(ch.UserId, true)
	if err != nil {
		common.ApiErrorT(c, "用户不存在")
		return
	}
	if user.Status != common.UserStatusEnabled {
		common.ApiErrorT(c, "账号已被禁用")
		return
	}
	setupLoginAtAuthVersion(user, user.AuthVersion, c)
}
