package system_setting

import "github.com/QuantumNous/new-api/setting/config"

// GlassSettings 液态玻璃外观
// 默认关闭，关闭时与原生外观完全一致
type GlassSettings struct {
	// Enabled 是否启用液态玻璃主题
	Enabled bool `json:"enabled"`
}

var defaultGlassSettings = GlassSettings{
	Enabled: false,
}

func init() {
	config.GlobalConfig.Register("glass", &defaultGlassSettings)
}

func GetGlassSettings() *GlassSettings {
	return &defaultGlassSettings
}
