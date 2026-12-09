package system_setting

import "github.com/QuantumNous/new-api/setting/config"

// AppearanceSettings 站点外观自定义
// 默认全部为空/关闭，启用后由前端动态应用
type AppearanceSettings struct {
	// BackgroundImage 背景图 URL，为空则不设置
	BackgroundImage string `json:"background_image"`
	// BackgroundOpacity 背景图不透明度（0-1），默认 1
	BackgroundOpacity float64 `json:"background_opacity"`
	// BackgroundBlur 背景图模糊半径（px），默认 0
	BackgroundBlur int `json:"background_blur"`
	// BackgroundFixed 背景图是否固定（不随内容滚动）
	BackgroundFixed bool `json:"background_fixed"`
	// FontFamily 自定义字体族名，为空则不设置
	FontFamily string `json:"font_family"`
	// FontURL 自定义字体文件 URL（woff2/woff/ttf），为空则不加载
	FontURL string `json:"font_url"`
	// FontWeight 字体粗细覆盖，为空则不设置
	FontWeight string `json:"font_weight"`
}

var defaultAppearanceSettings = AppearanceSettings{
	BackgroundImage:   "",
	BackgroundOpacity: 1,
	BackgroundBlur:    0,
	BackgroundFixed:   false,
	FontFamily:        "",
	FontURL:           "",
	FontWeight:        "",
}

func init() {
	config.GlobalConfig.Register("appearance", &defaultAppearanceSettings)
}

func GetAppearanceSettings() *AppearanceSettings {
	return &defaultAppearanceSettings
}
