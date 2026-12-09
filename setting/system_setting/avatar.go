package system_setting

import "github.com/QuantumNous/new-api/setting/config"

// AvatarSettings 头像自定义相关设置
type AvatarSettings struct {
	// Enabled 是否允许用户自定义头像
	Enabled bool `json:"enabled"`
	// MaxSizeKB 头像最大体积（KB），0 表示使用默认 512
	MaxSizeKB int `json:"max_size_kb"`
	// AllowedGroups 允许修改头像的用户分组，空表示不限制
	AllowedGroups []string `json:"allowed_groups"`
	// AllowedUserIds 额外允许修改头像的用户 ID（白名单，优先级最高）
	AllowedUserIds []int `json:"allowed_user_ids"`
	// DeniedUserIds 禁止修改头像的用户 ID（黑名单，优先级最高）
	DeniedUserIds []int `json:"denied_user_ids"`
	// MinRole 允许修改头像的最低角色（1=普通 10=管理员 100=Root），默认 1
	MinRole int `json:"min_role"`
	// AllowBase64 是否允许 data URI 形式的 base64 头像（体积会膨胀，默认关闭）
	AllowBase64 bool `json:"allow_base64"`
}

var defaultAvatarSettings = AvatarSettings{
	Enabled:        true,
	MaxSizeKB:      512,
	AllowedGroups:  []string{},
	AllowedUserIds: []int{},
	DeniedUserIds:  []int{},
	MinRole:        1,
	AllowBase64:    false,
}

func init() {
	config.GlobalConfig.Register("avatar", &defaultAvatarSettings)
}

func GetAvatarSettings() *AvatarSettings {
	return &defaultAvatarSettings
}
