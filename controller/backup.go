package controller

import (
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
)

// 单个备份包上限，防止把服务器内存打满
const backupUploadLimit = 256 << 20

func writeBackupError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrBackupPassTooShort), errors.Is(err, service.ErrBackupPassTooLong):
		common.ApiErrorT(c, err.Error())
	case errors.Is(err, service.ErrBackupPassword):
		common.ApiErrorT(c, "口令错误，无法解密这个备份")
	case errors.Is(err, service.ErrBackupFormat):
		common.ApiErrorT(c, "备份文件已损坏或格式不正确")
	case errors.Is(err, service.ErrBackupNotSQLite):
		common.ApiErrorT(c, "当前部署不是 SQLite，暂不支持自助备份")
	default:
		common.ApiErrorT(c, err.Error())
	}
}

type backupExportRequest struct {
	Password string `json:"password"`
}

// ExportBackup 生成加密备份并直接以附件下载。
func ExportBackup(c *gin.Context) {
	var req backupExportRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if err := service.ValidateBackupPassword(req.Password); err != nil {
		writeBackupError(c, err)
		return
	}
	bundle, manifest, err := service.CreateBackupBundle(req.Password)
	if err != nil {
		writeBackupError(c, err)
		return
	}
	operator := c.GetString("username")
	if operator == "" {
		operator = "unknown"
	}
	common.SysLog(common.LogText("backup exported by %s, size=%d", operator, len(bundle)))

	name := fmt.Sprintf("newapi-backup-%s.miaobk", time.Now().Format("20060102-150405"))
	c.Header("Content-Type", "application/octet-stream")
	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"; filename*=UTF-8''%s`, name, url.PathEscape(name)))
	c.Header("Content-Length", fmt.Sprintf("%d", len(bundle)))
	if manifest != nil {
		c.Header("X-Backup-Tables", fmt.Sprintf("%d", manifest.TableCount))
	}
	c.Header("Cache-Control", "no-store")
	_, _ = c.Writer.Write(bundle)
}

// InspectBackup 校验口令并读出备份信息，用于恢复前确认文件。
func InspectBackup(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, backupUploadLimit)
	password := c.PostForm("password")
	if err := service.ValidateBackupPassword(password); err != nil {
		writeBackupError(c, err)
		return
	}
	file, err := c.FormFile("file")
	if err != nil {
		common.ApiErrorT(c, "请选择备份文件")
		return
	}
	opened, err := file.Open()
	if err != nil {
		common.ApiErrorT(c, "读取备份文件失败")
		return
	}
	defer opened.Close()
	raw, err := io.ReadAll(opened)
	if err != nil {
		common.ApiErrorT(c, "读取备份文件失败")
		return
	}
	manifest, err := service.ReadBackupManifest(raw, password)
	if err != nil {
		writeBackupError(c, err)
		return
	}
	common.ApiSuccess(c, manifest)
}

// RestoreBackup 用上传的备份覆盖当前数据。
func RestoreBackup(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, backupUploadLimit)
	password := c.PostForm("password")
	if err := service.ValidateBackupPassword(password); err != nil {
		writeBackupError(c, err)
		return
	}
	// 二次确认，避免误点
	if strings.TrimSpace(c.PostForm("confirm")) != "RESTORE" {
		common.ApiErrorT(c, "请先确认恢复操作")
		return
	}
	file, err := c.FormFile("file")
	if err != nil {
		common.ApiErrorT(c, "请选择备份文件")
		return
	}
	opened, err := file.Open()
	if err != nil {
		common.ApiErrorT(c, "读取备份文件失败")
		return
	}
	defer opened.Close()
	raw, err := io.ReadAll(opened)
	if err != nil {
		common.ApiErrorT(c, "读取备份文件失败")
		return
	}
	operator := c.GetString("username")
	if operator == "" {
		operator = "unknown"
	}
	common.SysLog(common.LogText("backup restore started by %s, size=%d", operator, len(raw)))
	manifest, err := service.RestoreBackup(raw, password)
	if err != nil {
		common.SysError("backup restore failed: " + err.Error())
		writeBackupError(c, err)
		return
	}
	common.SysLog(common.LogText("backup restore finished by %s", operator))
	common.ApiSuccessT(c, "恢复完成，请重新登录", gin.H{"manifest": manifest})
}

// BackupStatus 告诉前端当前是否支持备份、以及容量参考。
func BackupStatus(c *gin.Context) {
	dbType := common.MainDatabaseType()
	data := gin.H{
		"supported":     dbType == common.DatabaseTypeSQLite,
		"database_type": string(dbType),
		"min_password":  6,
		"max_upload_mb": backupUploadLimit >> 20,
	}
	var users, channels, tokens int64
	_ = model.DB.Model(&model.User{}).Count(&users).Error
	_ = model.DB.Model(&model.Channel{}).Count(&channels).Error
	_ = model.DB.Model(&model.Token{}).Count(&tokens).Error
	data["counts"] = gin.H{"users": users, "channels": channels, "tokens": tokens}
	common.ApiSuccess(c, data)
}

var _ = middleware.AdminAuth
