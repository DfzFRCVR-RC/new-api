package service

import (
	"archive/zip"
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"golang.org/x/crypto/pbkdf2"
)

// 备份包格式：
//   magic(8) | version(1) | salt(16) | nonce(12) | ciphertext...
// 明文部分是 zip，内含 data.db 与 manifest.json。
var backupMagic = [8]byte{'M', 'I', 'A', 'O', 'B', 'K', 'P', '1'}

const (
	backupVersion     = 1
	backupSaltSize    = 16
	backupKeyRounds   = 210000
	backupMinPassLen  = 6
	backupMaxPassLen  = 128
	backupMinSizeByte = 1
)

var (
	ErrBackupPassTooShort = errors.New("口令至少需要 6 位")
	ErrBackupPassTooLong  = errors.New("口令过长")
	ErrBackupFormat       = errors.New("备份文件格式不正确")
	ErrBackupPassword     = errors.New("口令错误，无法解密")
	ErrBackupNotSQLite    = errors.New("当前部署不是 SQLite，暂不支持自助备份")
)

// BackupManifest 记录备份时的环境信息，恢复前可据此核对。
type BackupManifest struct {
	Version      int    `json:"version"`
	CreatedAt    int64  `json:"created_at"`
	SystemName   string `json:"system_name"`
	InstanceID   string `json:"instance_id,omitempty"`
	DatabaseType string `json:"database_type"`
	TableCount   int    `json:"table_count"`
	AppVersion   string `json:"app_version,omitempty"`
}

// ValidateBackupPassword 校验口令长度要求。
func ValidateBackupPassword(password string) error {
	if len([]rune(password)) < backupMinPassLen {
		return ErrBackupPassTooShort
	}
	if len([]rune(password)) > backupMaxPassLen {
		return ErrBackupPassTooLong
	}
	return nil
}

// sqliteFilePath 从 DSN 中还原出数据库文件路径。
func sqliteFilePath() (string, error) {
	dsn := strings.TrimSpace(common.SQLitePath)
	if dsn == "" {
		return "", ErrBackupNotSQLite
	}
	path := dsn
	if idx := strings.IndexAny(path, "?"); idx >= 0 {
		path = path[:idx]
	}
	path = strings.TrimSpace(path)
	if path == "" || path == ":memory:" || strings.HasPrefix(path, "file::memory:") {
		return "", ErrBackupNotSQLite
	}
	if !filepath.IsAbs(path) {
		workingDir, err := os.Getwd()
		if err != nil {
			return "", err
		}
		path = filepath.Join(workingDir, path)
	}
	return path, nil
}

// snapshotSQLite 用 VACUUM INTO 导出一致性快照。
// 直接复制 .db 文件会漏掉 WAL 里尚未合并的数据，必须走这条路径。
func snapshotSQLite() ([]byte, error) {
	dbPath, err := sqliteFilePath()
	if err != nil {
		return nil, err
	}
	if _, err := os.Stat(dbPath); err != nil {
		return nil, fmt.Errorf("%w: %v", ErrBackupNotSQLite, err)
	}
	workingDir, err := os.MkdirTemp("", "newapi-backup-*")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(workingDir)

	target := filepath.Join(workingDir, "snapshot.db")
	// 路径只包含我们自己生成的临时目录，做一次转义以防引号问题
	safeTarget := strings.ReplaceAll(target, "'", "''")
	if err := model.DB.Exec("VACUUM INTO '" + safeTarget + "'").Error; err != nil {
		return nil, err
	}
	data, err := os.ReadFile(target)
	if err != nil {
		return nil, err
	}
	if len(data) < backupMinSizeByte {
		return nil, ErrBackupFormat
	}
	return data, nil
}

// buildBackupZip 把数据库快照与清单打包成 zip。
func buildBackupZip(snapshot []byte) ([]byte, error) {
	manifest, err := buildManifest()
	if err != nil {
		return nil, err
	}
	buf := &bytes.Buffer{}
	writer := zip.NewWriter(buf)

	metaEntry, err := writer.Create("manifest.json")
	if err != nil {
		return nil, err
	}
	encoded, err := json.MarshalIndent(manifest, "", "  ")
	if err != nil {
		return nil, err
	}
	if _, err := metaEntry.Write(encoded); err != nil {
		return nil, err
	}

	dbEntry, err := writer.Create("data.db")
	if err != nil {
		return nil, err
	}
	if _, err := dbEntry.Write(snapshot); err != nil {
		return nil, err
	}
	if err := writer.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func buildManifest() (*BackupManifest, error) {
	var tableCount int
	if err := model.DB.Raw("SELECT COUNT(*) FROM sqlite_master WHERE type='table'").Scan(&tableCount).Error; err != nil {
		tableCount = 0
	}
	instanceID := ""
	common.OptionMapRWMutex.RLock()
	if v, ok := common.OptionMap["InstanceId"]; ok {
		instanceID = v
	}
	common.OptionMapRWMutex.RUnlock()
	return &BackupManifest{
		Version:      backupVersion,
		CreatedAt:    time.Now().Unix(),
		SystemName:   common.SystemName,
		InstanceID:   instanceID,
		DatabaseType: string(common.DatabaseTypeSQLite),
		TableCount:   tableCount,
	}, nil
}

// encryptBackup 用口令派生密钥并整体加密。
func encryptBackup(plain []byte, password string) ([]byte, error) {
	salt := make([]byte, backupSaltSize)
	if _, err := rand.Read(salt); err != nil {
		return nil, err
	}
	key := pbkdf2.Key([]byte(password), salt, backupKeyRounds, 32, sha256.New)
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return nil, err
	}
	ciphertext := gcm.Seal(nil, nonce, plain, backupMagic[:])

	out := &bytes.Buffer{}
	out.Write(backupMagic[:])
	out.WriteByte(backupVersion)
	out.Write(salt)
	out.Write(nonce)
	out.Write(ciphertext)
	return out.Bytes(), nil
}

// decryptBackup 用口令解密备份包。
func decryptBackup(raw []byte, password string) ([]byte, error) {
	headerLen := len(backupMagic) + 1 + backupSaltSize
	if len(raw) < headerLen+12 {
		return nil, ErrBackupFormat
	}
	if !bytes.Equal(raw[:len(backupMagic)], backupMagic[:]) {
		return nil, ErrBackupFormat
	}
	if raw[len(backupMagic)] != backupVersion {
		return nil, ErrBackupFormat
	}
	salt := raw[len(backupMagic)+1 : headerLen]
	key := pbkdf2.Key([]byte(password), salt, backupKeyRounds, 32, sha256.New)
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	nonceStart := headerLen
	nonceEnd := nonceStart + gcm.NonceSize()
	if len(raw) <= nonceEnd {
		return nil, ErrBackupFormat
	}
	plain, err := gcm.Open(nil, raw[nonceStart:nonceEnd], raw[nonceEnd:], backupMagic[:])
	if err != nil {
		return nil, ErrBackupPassword
	}
	return plain, nil
}

// CreateBackupBundle 生成可下载的加密备份字节流。
func CreateBackupBundle(password string) ([]byte, *BackupManifest, error) {
	if err := ValidateBackupPassword(password); err != nil {
		return nil, nil, err
	}
	snapshot, err := snapshotSQLite()
	if err != nil {
		return nil, nil, err
	}
	zipped, err := buildBackupZip(snapshot)
	if err != nil {
		return nil, nil, err
	}
	encrypted, err := encryptBackup(zipped, password)
	if err != nil {
		return nil, nil, err
	}
	manifest, _ := buildManifest()
	return encrypted, manifest, nil
}

// ReadBackupManifest 在不恢复的前提下读出备份信息，用于确认文件是否正确。
func ReadBackupManifest(raw []byte, password string) (*BackupManifest, error) {
	zipped, err := decryptBackup(raw, password)
	if err != nil {
		return nil, err
	}
	reader, err := zip.NewReader(bytes.NewReader(zipped), int64(len(zipped)))
	if err != nil {
		return nil, ErrBackupFormat
	}
	for _, file := range reader.File {
		if file.Name != "manifest.json" {
			continue
		}
		opened, err := file.Open()
		if err != nil {
			return nil, err
		}
		content, err := io.ReadAll(opened)
		_ = opened.Close()
		if err != nil {
			return nil, err
		}
		manifest := &BackupManifest{}
		if err := json.Unmarshal(content, manifest); err != nil {
			return nil, ErrBackupFormat
		}
		return manifest, nil
	}
	return nil, ErrBackupFormat
}

// 保证 encoding/binary 被使用（版本字段预留扩展）
var _ = binary.BigEndian

// RestoreBackup 用备份包覆盖当前数据库。
// 先对现有库做一次回滚点，替换失败就还原，尽量不把系统搞坏。
func RestoreBackup(raw []byte, password string) (*BackupManifest, error) {
	if err := ValidateBackupPassword(password); err != nil {
		return nil, err
	}
	dbPath, err := sqliteFilePath()
	if err != nil {
		return nil, err
	}
	zipped, err := decryptBackup(raw, password)
	if err != nil {
		return nil, err
	}
	reader, err := zip.NewReader(bytes.NewReader(zipped), int64(len(zipped)))
	if err != nil {
		return nil, ErrBackupFormat
	}
	var manifest *BackupManifest
	var dbBytes []byte
	for _, file := range reader.File {
		switch file.Name {
		case "manifest.json":
			opened, openErr := file.Open()
			if openErr != nil {
				return nil, openErr
			}
			content, readErr := io.ReadAll(opened)
			_ = opened.Close()
			if readErr != nil {
				return nil, readErr
			}
			manifest = &BackupManifest{}
			if err := json.Unmarshal(content, manifest); err != nil {
				return nil, ErrBackupFormat
			}
		case "data.db":
			opened, openErr := file.Open()
			if openErr != nil {
				return nil, openErr
			}
			content, readErr := io.ReadAll(opened)
			_ = opened.Close()
			if readErr != nil {
				return nil, readErr
			}
			dbBytes = content
		}
	}
	if len(dbBytes) == 0 || manifest == nil {
		return nil, ErrBackupFormat
	}
	// 简单校验：必须是 SQLite 文件头
	if len(dbBytes) < 16 || string(dbBytes[:15]) != "SQLite format 3" {
		return nil, ErrBackupFormat
	}

	rollbackPath := dbPath + ".rollback-" + time.Now().Format("20060102030405")
	if err := os.Rename(dbPath, rollbackPath); err != nil {
		return nil, fmt.Errorf("备份现有数据库失败: %w", err)
	}
	restore := func() error {
		if err := model.CloseDB(); err != nil {
			return err
		}
		return os.Rename(rollbackPath, dbPath)
	}
	if err := model.CloseDB(); err != nil {
		_ = os.Rename(rollbackPath, dbPath)
		return nil, fmt.Errorf("关闭数据库失败: %w", err)
	}
	// WAL/SHM 属于旧库，必须清掉，否则会和新库内容混在一起
	for _, suffix := range []string{"-wal", "-shm"} {
		_ = os.Remove(dbPath + suffix)
	}
	if err := os.WriteFile(dbPath, dbBytes, 0o644); err != nil {
		_ = restore()
		return nil, fmt.Errorf("写入备份数据失败: %w", err)
	}
	if err := model.InitDB(); err != nil {
		_ = restore()
		if retryErr := model.InitDB(); retryErr != nil {
			return nil, fmt.Errorf("恢复后重新连接失败: %w", retryErr)
		}
		return nil, fmt.Errorf("恢复后初始化失败: %w", err)
	}
	// 先建好配置映射表，才能把新库里的配置灌进去
	model.InitOptionMap()
	if err := model.LoadOptionsFromDatabase(); err != nil {
		return nil, fmt.Errorf("重新加载配置失败: %w", err)
	}
	_ = os.Remove(rollbackPath)
	return manifest, nil
}
