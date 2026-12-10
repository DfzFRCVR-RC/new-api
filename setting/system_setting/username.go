package system_setting

import "github.com/QuantumNous/new-api/setting/config"

// UsernameSettings 用户名修改相关设置
type UsernameSettings struct {
	// AllowUserApply 是否允许用户提交改名申请
	AllowUserApply bool `json:"allow_user_apply"`
	// AllowAdminDirect 是否允许管理员直接改名（不经过申请流程）
	AllowAdminDirect bool `json:"allow_admin_direct"`
	// AllowUserWithdraw 是否允许用户撤回待审批的申请
	AllowUserWithdraw bool `json:"allow_user_withdraw"`
	// NotifyOnReview 审批结果是否通过 Telegram 机器人通知用户
	NotifyOnReview bool `json:"notify_on_review"`
	// MinLength 用户名最小长度
	MinLength int `json:"min_length"`
	// MaxLength 用户名最大长度
	MaxLength int `json:"max_length"`
}

var defaultUsernameSettings = UsernameSettings{
	AllowUserApply:    true,
	AllowAdminDirect:  true,
	AllowUserWithdraw: true,
	NotifyOnReview:    false,
	MinLength:         3,
	MaxLength:         20,
}

func init() {
	config.GlobalConfig.Register("username", &defaultUsernameSettings)
}

func GetUsernameSettings() *UsernameSettings {
	return &defaultUsernameSettings
}
