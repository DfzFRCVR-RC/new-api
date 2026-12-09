package model

import "github.com/QuantumNous/new-api/common"

// 申请状态
const (
	UsernameRequestPending  = 0 // 待审批
	UsernameRequestApproved = 1 // 已通过
	UsernameRequestRejected = 2 // 已拒绝
)

// UsernameRequest 用户名修改申请
type UsernameRequest struct {
	Id          int    `json:"id" gorm:"primaryKey"`
	UserId      int    `json:"user_id" gorm:"index;not null"`
	OldUsername string `json:"old_username" gorm:"type:varchar(32)"`
	NewUsername string `json:"new_username" gorm:"type:varchar(32);not null"`
	Reason      string `json:"reason" gorm:"type:varchar(255)"`
	Status      int    `json:"status" gorm:"type:int;default:0;index"`
	ReviewerId  int    `json:"reviewer_id" gorm:"type:int;default:0"`
	ReviewNote  string `json:"review_note" gorm:"type:varchar(255)"`
	CreatedAt   int64  `json:"created_at" gorm:"autoCreateTime"`
	UpdatedAt   int64  `json:"updated_at" gorm:"autoUpdateTime"`
}

func (UsernameRequest) TableName() string {
	return "username_requests"
}

// HasPendingUsernameRequest 该用户是否还有待审批的申请
func HasPendingUsernameRequest(userId int) (bool, error) {
	var count int64
	err := DB.Model(&UsernameRequest{}).
		Where("user_id = ? AND status = ?", userId, UsernameRequestPending).
		Count(&count).Error
	return count > 0, err
}

// CreateUsernameRequest 创建申请
func CreateUsernameRequest(req *UsernameRequest) error {
	return DB.Create(req).Error
}

// GetPendingUsernameRequests 列出待审批申请
func GetPendingUsernameRequests() ([]UsernameRequest, error) {
	var list []UsernameRequest
	err := DB.Where("status = ?", UsernameRequestPending).
		Order("created_at asc").Find(&list).Error
	return list, err
}

// GetUsernameRequestById 按 ID 取申请
func GetUsernameRequestById(id int) (*UsernameRequest, error) {
	var r UsernameRequest
	err := DB.First(&r, id).Error
	if err != nil {
		return nil, err
	}
	return &r, nil
}

// UpdateUsernameRequest 更新申请
func UpdateUsernameRequest(r *UsernameRequest) error {
	return DB.Save(r).Error
}

// ChangeUsername 修改用户名（带唯一性校验）
func ChangeUsername(userId int, newName string) error {
	var exists int64
	if err := DB.Model(&User{}).Where("username = ? AND id != ?", newName, userId).Count(&exists).Error; err != nil {
		return err
	}
	if exists > 0 {
		return common.NewMessage("用户名已被占用")
	}
	return DB.Model(&User{}).Where("id = ?", userId).Update("username", newName).Error
}
