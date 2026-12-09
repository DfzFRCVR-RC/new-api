package model

import (
	"encoding/base64"
	"fmt"
	"strings"

	"github.com/QuantumNous/new-api/setting/system_setting"
)

// CheckAvatarPermission 校验用户能否设置该头像，返回空字符串表示通过
func CheckAvatarPermission(user *User, avatar string) string {
	cfg := system_setting.GetAvatarSettings()

	// 1. 全局开关
	// 关闭时：已有头像保持不变（不清除），但任何人都不能再改（含清除）
	// 管理员通过后台直接写数据库/API 可绕过，用于代用户设置
	if !cfg.Enabled {
		return "头像自定义功能已关闭，如需修改请联系管理员"
	}

	// 2. 角色限制
	if cfg.MinRole > 0 && user.Role < cfg.MinRole {
		return "你的角色等级不足，无法修改头像"
	}

	// 3. 黑名单优先
	for _, id := range cfg.DeniedUserIds {
		if id == user.Id {
			return "你的账号被禁止修改头像"
		}
	}

	// 4. 白名单直接放行（跳过分组检查）
	whitelisted := false
	for _, id := range cfg.AllowedUserIds {
		if id == user.Id {
			whitelisted = true
			break
		}
	}

	// 5. 分组限制
	if !whitelisted && len(cfg.AllowedGroups) > 0 {
		ok := false
		for _, g := range cfg.AllowedGroups {
			if g == user.Group {
				ok = true
				break
			}
		}
		if !ok {
			return fmt.Sprintf("当前分组（%s）无权修改头像", user.Group)
		}
	}

	// 6. 空字符串 = 清除头像
	if avatar == "" {
		return ""
	}

	// 7. 大小限制
	maxKB := cfg.MaxSizeKB
	if maxKB <= 0 {
		maxKB = 512
	}
	maxBytes := maxKB * 1024

	// 8. 格式校验
	if strings.HasPrefix(avatar, "data:") {
		// base64 data URI
		if !cfg.AllowBase64 {
			return "不允许使用 base64 格式头像，请使用图片链接"
		}
		comma := strings.Index(avatar, ",")
		if comma < 0 {
			return "头像数据格式错误"
		}
		meta := avatar[:comma]
		if !strings.Contains(meta, "image/png") &&
			!strings.Contains(meta, "image/jpeg") &&
			!strings.Contains(meta, "image/webp") {
			return "只支持 PNG / JPEG / WebP 格式"
		}
		payload := avatar[comma+1:]
		decoded, err := base64.StdEncoding.DecodeString(payload)
		if err != nil {
			return "头像数据不是合法的 base64"
		}
		if len(decoded) > maxBytes {
			return fmt.Sprintf("头像不能超过 %d KB", maxKB)
		}
		return ""
	}

	// 9. URL 形式：只做基本校验
	lower := strings.ToLower(avatar)
	if !strings.HasPrefix(lower, "http://") && !strings.HasPrefix(lower, "https://") {
		return "头像必须是 http(s) 链接或 base64 图片"
	}
	if len(avatar) > 2048 {
		return "头像链接过长"
	}
	return ""
}
