package controller

import (
	"crypto/rand"
	"fmt"
	"math/big"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service/telegrambot"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

// GenerateTelegramBindCode 网页端生成绑定验证码
func GenerateTelegramBindCode(c *gin.Context) {
	cfg := system_setting.GetTelegramBotSettings()
	if !cfg.Enabled {
		common.ApiErrorT(c, "Telegram 机器人未启用")
		return
	}

	userId := c.GetInt("id")

	// 已绑定的不能再生成
	if exist, _ := model.GetTelegramBotLinkByUserId(userId); exist != nil {
		common.ApiErrorT(c, "你已绑定 Telegram，如需换绑请先解绑")
		return
	}

	// 生成 6 位数字
	code, err := randomDigits(6)
	if err != nil {
		common.ApiError(c, err)
		return
	}

	ttl := cfg.CodeTTL
	if ttl <= 0 {
		ttl = 300
	}

	row := &model.TelegramLoginCode{
		Code:      code,
		UserId:    userId,
		ExpiresAt: time.Now().Unix() + int64(ttl),
	}
	if err := model.CreateTelegramLoginCode(row); err != nil {
		common.ApiError(c, err)
		return
	}

	// 顺带清理过期数据
	go model.CleanExpiredTelegramCodes()

	botStatus := telegrambot.Get().GetStatus()

	common.ApiSuccess(c, gin.H{
		"code":       code,
		"expires_in": ttl,
		"bot_name":   botStatus.Username,
	})
}

// GetTelegramBindStatus 查询绑定状态
func GetTelegramBindStatus(c *gin.Context) {
	cfg := system_setting.GetTelegramBotSettings()
	userId := c.GetInt("id")

	link, _ := model.GetTelegramBotLinkByUserId(userId)
	bound := link != nil

	data := gin.H{
		"enabled": cfg.Enabled,
		"bound":   bound,
	}
	if bound {
		data["telegram_id"] = link.TelegramId
		data["username"] = link.Username
		data["first_name"] = link.FirstName
	}
	botStatus := telegrambot.Get().GetStatus()
	data["bot_name"] = botStatus.Username
	data["bot_running"] = botStatus.Running

	common.ApiSuccess(c, data)
}

// UnbindTelegramBot 用户自助解绑
func UnbindTelegramBot(c *gin.Context) {
	userId := c.GetInt("id")
	if err := model.DeleteTelegramBotLink(userId); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccessT(c, "已解除绑定", nil)
}

// randomDigits 生成 n 位随机数字
func randomDigits(n int) (string, error) {
	max := new(big.Int).Exp(big.NewInt(10), big.NewInt(int64(n)), nil)
	v, err := rand.Int(rand.Reader, max)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%0*s", n, v.String()), nil
}
