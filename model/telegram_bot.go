package model

import "github.com/QuantumNous/new-api/common"

// TelegramBotLink 用户与 Telegram 账号的绑定关系（Bot 侧）
type TelegramBotLink struct {
	Id         int   `json:"id" gorm:"primaryKey"`
	UserId     int   `json:"user_id" gorm:"uniqueIndex;not null"`
	TelegramId int64 `json:"telegram_id" gorm:"uniqueIndex;not null"`
	Username   string `json:"username" gorm:"type:varchar(64)"`  // TG 用户名
	FirstName  string `json:"first_name" gorm:"type:varchar(64)"`
	CreatedAt  int64 `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt  int64 `json:"updated_at" gorm:"autoUpdateTime"`
}

func (TelegramBotLink) TableName() string {
	return "telegram_bot_links"
}

// TelegramLoginCode Bot 验证码登录
type TelegramLoginCode struct {
	Id        int   `json:"id" gorm:"primaryKey"`
	Code      string `json:"code" gorm:"type:varchar(16);index;not null"`
	UserId    int   `json:"user_id" gorm:"index;not null"`
	ExpiresAt int64 `json:"expires_at" gorm:"not null"`
	Used      bool  `json:"used" gorm:"default:false"`
	CreatedAt int64 `json:"created_at" gorm:"autoCreateTime"`
}

func (TelegramLoginCode) TableName() string {
	return "telegram_login_codes"
}

// TelegramLoginLink 一次性登录链接
type TelegramLoginLink struct {
	Id        int    `json:"id" gorm:"primaryKey"`
	Token     string `json:"token" gorm:"type:varchar(64);uniqueIndex;not null"`
	UserId    int    `json:"user_id" gorm:"index;not null"`
	ExpiresAt int64  `json:"expires_at" gorm:"not null"`
	Used      bool   `json:"used" gorm:"default:false"`
	CreatedAt int64  `json:"created_at" gorm:"autoCreateTime"`
}

func (TelegramLoginLink) TableName() string {
	return "telegram_login_links"
}

// TelegramBotSession 交互式会话状态（创建密钥等）
type TelegramBotSession struct {
	Id        int    `json:"id" gorm:"primaryKey"`
	ChatId    int64  `json:"chat_id" gorm:"uniqueIndex;not null"`
	UserId    int    `json:"user_id" gorm:"index;not null"`
	State     string `json:"state" gorm:"type:varchar(64)"` // 当前步骤
	Payload   string `json:"payload" gorm:"type:text"`      // JSON 暂存
	UpdatedAt int64  `json:"updated_at" gorm:"autoUpdateTime"`
}

func (TelegramBotSession) TableName() string {
	return "telegram_bot_sessions"
}

// ---- 查询方法 ----

// GetTelegramBotLinkByTelegramId 按 TG ID 查绑定
func GetTelegramBotLinkByTelegramId(tgId int64) (*TelegramBotLink, error) {
	var link TelegramBotLink
	err := DB.Where("telegram_id = ?", tgId).First(&link).Error
	if err != nil {
		return nil, err
	}
	return &link, nil
}

// GetTelegramBotLinkByUserId 按用户 ID 查绑定
func GetTelegramBotLinkByUserId(userId int) (*TelegramBotLink, error) {
	var link TelegramBotLink
	err := DB.Where("user_id = ?", userId).First(&link).Error
	if err != nil {
		return nil, err
	}
	return &link, nil
}

// UpsertTelegramBotLink 创建或更新绑定
func UpsertTelegramBotLink(link *TelegramBotLink) error {
	return DB.Save(link).Error
}

// DeleteTelegramBotLink 解绑
func DeleteTelegramBotLink(userId int) error {
	return DB.Where("user_id = ?", userId).Delete(&TelegramBotLink{}).Error
}

// CreateTelegramLoginCode 生成验证码
func CreateTelegramLoginCode(code *TelegramLoginCode) error {
	return DB.Create(code).Error
}

// ConsumeTelegramLoginCode 消费验证码（原子）
func ConsumeTelegramLoginCode(code string) (*TelegramLoginCode, error) {
	var row TelegramLoginCode
	// 未使用且未过期
	err := DB.Where("code = ? AND used = ? AND expires_at > ?", code, false, common.GetTimestamp()).
		Order("created_at desc").First(&row).Error
	if err != nil {
		return nil, err
	}
	// 标记已用
	if err := DB.Model(&row).Update("used", true).Error; err != nil {
		return nil, err
	}
	return &row, nil
}

// CleanExpiredTelegramCodes 清理过期验证码与链接
func CleanExpiredTelegramCodes() {
	now := common.GetTimestamp()
	DB.Where("expires_at < ?", now).Delete(&TelegramLoginCode{})
	DB.Where("expires_at < ?", now).Delete(&TelegramLoginLink{})
}

// GetTelegramBotSession 取会话状态
func GetTelegramBotSession(chatId int64) (*TelegramBotSession, error) {
	var s TelegramBotSession
	err := DB.Where("chat_id = ?", chatId).First(&s).Error
	if err != nil {
		return nil, err
	}
	return &s, nil
}

// SaveTelegramBotSession 保存会话状态
func SaveTelegramBotSession(s *TelegramBotSession) error {
	return DB.Save(s).Error
}

// ClearTelegramBotSession 清空会话状态
func ClearTelegramBotSession(chatId int64) error {
	return DB.Where("chat_id = ?", chatId).Delete(&TelegramBotSession{}).Error
}
