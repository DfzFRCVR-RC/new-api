package system_setting

import "github.com/QuantumNous/new-api/setting/config"

// GlassSettings 液态玻璃外观
// 默认关闭，关闭时与原生外观完全一致
type GlassSettings struct {
	// Enabled 是否启用液态玻璃主题
	Enabled bool `json:"enabled"`
	// Accent 主色调（hex，如 #007AFF），留空用默认蓝
	Accent string `json:"accent"`
	// Radius 圆角大小（px），0 用默认 28
	Radius int `json:"radius"`
}

var defaultGlassSettings = GlassSettings{
	Enabled: false,
	Accent:  "#007AFF",
	Radius:  28,
}

func init() {
	config.GlobalConfig.Register("glass", &defaultGlassSettings)
}

func GetGlassSettings() *GlassSettings {
	return &defaultGlassSettings
}
