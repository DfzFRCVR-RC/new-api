package system_setting

import "github.com/QuantumNous/new-api/setting/config"

// TelegramBotSettings Telegram 机器人设置
// 默认全部关闭/为空，不影响原生 Telegram OAuth
type TelegramBotSettings struct {
	// Enabled 机器人总开关
	Enabled bool `json:"enabled"`
	// Token Bot Token（从 @BotFather 获取）
	Token string `json:"token"`
	// Public 是否对外开放
	// false: 未绑定的用户什么都收不到（仅回复"未开放"）
	// true:  未绑定的用户会被引导注册
	Public bool `json:"public"`
	// LoginEnabled 是否允许通过机器人登录网页
	LoginEnabled bool `json:"login_enabled"`
	// CodeTTL 验证码有效期（秒），固定 300
	CodeTTL int `json:"code_ttl"`
	// LinkTTL 链接有效期（秒），固定 3600
	LinkTTL int `json:"link_ttl"`
}

var defaultTelegramBotSettings = TelegramBotSettings{
	Enabled: false,
	Token:   "",
	Public:  false,
	LoginEnabled: false,
	CodeTTL:      300,
	LinkTTL: 3600,
}

func init() {
	config.GlobalConfig.Register("telegram_bot", &defaultTelegramBotSettings)
}

func GetTelegramBotSettings() *TelegramBotSettings {
	return &defaultTelegramBotSettings
}
