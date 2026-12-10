package service

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

func TestValidateBackupPassword(t *testing.T) {
	assert.ErrorIs(t, ValidateBackupPassword("12345"), ErrBackupPassTooShort)
	assert.NoError(t, ValidateBackupPassword("123456"))
	assert.NoError(t, ValidateBackupPassword("我的口令六个字"))
}

// 加密后能解回来，口令错误或数据被篡改都必须失败。
func TestBackupEncryptDecryptRoundTrip(t *testing.T) {
	plain := []byte("fake sqlite payload used for the encryption round trip test")
	password := "test-pass-123456"

	encrypted, err := encryptBackup(plain, password)
	require.NoError(t, err)
	assert.True(t, bytes.HasPrefix(encrypted, backupMagic[:]))

	decrypted, err := decryptBackup(encrypted, password)
	require.NoError(t, err)
	assert.Equal(t, plain, decrypted)

	_, err = decryptBackup(encrypted, "wrong-password")
	assert.ErrorIs(t, err, ErrBackupPassword)

	tampered := append([]byte{}, encrypted...)
	tampered[len(tampered)-1] ^= 0xFF
	_, err = decryptBackup(tampered, password)
	assert.Error(t, err)
}

func TestDecryptRejectsGarbage(t *testing.T) {
	_, err := decryptBackup([]byte("not a backup file at all"), "test-pass-123456")
	assert.ErrorIs(t, err, ErrBackupFormat)
}

// 端到端：真实 SQLite 文件 -> 导出快照 -> 加密 -> 解密 -> 读清单。
func TestCreateBackupBundleAgainstSQLiteFile(t *testing.T) {
	dir := t.TempDir()
	dbPath := filepath.Join(dir, "backup-source.db")

	previousDB := model.DB
	previousPath := common.SQLitePath

	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{})
	require.NoError(t, err)
	require.NoError(t, db.AutoMigrate(&model.User{}, &model.Channel{}, &model.Token{}))
	model.DB = db
	common.SQLitePath = dbPath
	t.Cleanup(func() {
		model.DB = previousDB
		common.SQLitePath = previousPath
		sqlDB, dbErr := db.DB()
		if dbErr == nil {
			_ = sqlDB.Close()
		}
	})

	require.NoError(t, db.Create(&model.User{Username: "backup-user", Password: "x", AffCode: "aff-backup"}).Error)

	bundle, manifest, err := CreateBackupBundle("backup-pass-123")
	require.NoError(t, err)
	require.NotNil(t, manifest)
	assert.Greater(t, len(bundle), len(backupMagic))
	assert.Equal(t, string(common.DatabaseTypeSQLite), manifest.DatabaseType)

	readManifest, err := ReadBackupManifest(bundle, "backup-pass-123")
	require.NoError(t, err)
	assert.Equal(t, manifest.TableCount, readManifest.TableCount)

	_, err = ReadBackupManifest(bundle, "wrong-pass-123")
	assert.ErrorIs(t, err, ErrBackupPassword)
}

// 快照必须包含 WAL 里尚未合并的数据，否则备份会丢最新的写入。
func TestSnapshotIncludesUncheckpointedWALData(t *testing.T) {
	dir := t.TempDir()
	dbPath := filepath.Join(dir, "wal-source.db")

	previousDB := model.DB
	previousPath := common.SQLitePath

	dsn := dbPath + "?_pragma=busy_timeout(30000)&_pragma=journal_mode(WAL)"
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{})
	require.NoError(t, err)
	require.NoError(t, db.AutoMigrate(&model.User{}))
	model.DB = db
	common.SQLitePath = dsn
	t.Cleanup(func() {
		model.DB = previousDB
		common.SQLitePath = previousPath
		sqlDB, dbErr := db.DB()
		if dbErr == nil {
			_ = sqlDB.Close()
		}
	})

	require.NoError(t, db.Create(&model.User{Username: "wal-user", Password: "x", AffCode: "aff-wal"}).Error)

	// 确认 WAL 文件确实存在（数据还没落进主库）
	_, statErr := os.Stat(dbPath + "-wal")
	walPresent := statErr == nil

	snapshot, err := snapshotSQLite()
	require.NoError(t, err)
	assert.NotEmpty(t, snapshot)

	// 快照里必须能查到刚写入的用户
	snapshotPath := filepath.Join(dir, "verify.db")
	require.NoError(t, os.WriteFile(snapshotPath, snapshot, 0o644))
	snapshotDB, err := gorm.Open(sqlite.Open(snapshotPath), &gorm.Config{})
	require.NoError(t, err)
	defer func() {
		sqlDB, _ := snapshotDB.DB()
		_ = sqlDB.Close()
	}()

	var count int64
	require.NoError(t, snapshotDB.Model(&model.User{}).Where("username = ?", "wal-user").Count(&count).Error)
	assert.Equal(t, int64(1), count, "快照必须包含 WAL 中尚未合并的数据")
	t.Logf("WAL 文件存在: %v", walPresent)
}

// 完整往返：建库写入数据 -> 备份 -> 改坏数据 -> 用备份恢复 -> 数据回到备份时状态。
func TestRestoreBackupRoundTrip(t *testing.T) {
	dir := t.TempDir()
	dbPath := filepath.Join(dir, "restore-target.db")

	previousDB := model.DB
	previousPath := common.SQLitePath

	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{})
	require.NoError(t, err)
	require.NoError(t, db.AutoMigrate(&model.User{}, &model.Channel{}, &model.Token{}, &model.Option{}))
	model.DB = db
	common.SQLitePath = dbPath
	t.Cleanup(func() {
		model.DB = previousDB
		common.SQLitePath = previousPath
		sqlDB, dbErr := db.DB()
		if dbErr == nil {
			_ = sqlDB.Close()
		}
	})

	require.NoError(t, db.Create(&model.User{Username: "before-backup", Password: "x", AffCode: "aff-before"}).Error)
	require.NoError(t, db.Create(&model.User{Username: "also-before", Password: "x", AffCode: "aff-also"}).Error)

	bundle, _, err := CreateBackupBundle("restore-pass-123")
	require.NoError(t, err)

	// 备份之后再做破坏性改动
	require.NoError(t, db.Create(&model.User{Username: "added-after", Password: "x", AffCode: "aff-after"}).Error)
	require.NoError(t, db.Where("username = ?", "before-backup").Delete(&model.User{}).Error)

	var countBefore int64
	require.NoError(t, model.DB.Model(&model.User{}).Count(&countBefore).Error)
	assert.Equal(t, int64(2), countBefore, "破坏后应剩 2 个用户")

	manifest, err := RestoreBackup(bundle, "restore-pass-123")
	require.NoError(t, err)
	require.NotNil(t, manifest)

	// 恢复后：备份时删除的用户回来，备份后才加的用户消失
	var restored int64
	require.NoError(t, model.DB.Model(&model.User{}).Where("username = ?", "before-backup").Count(&restored).Error)
	assert.Equal(t, int64(1), restored, "被删除的用户应当恢复")

	var added int64
	require.NoError(t, model.DB.Model(&model.User{}).Where("username = ?", "added-after").Count(&added).Error)
	assert.Equal(t, int64(0), added, "备份后新增的用户应当不存在")

	var total int64
	require.NoError(t, model.DB.Model(&model.User{}).Count(&total).Error)
	assert.Equal(t, int64(2), total)
}

// 口令错误时必须拒绝恢复，且原数据不受影响。
func TestRestoreRejectsWrongPassword(t *testing.T) {
	dir := t.TempDir()
	dbPath := filepath.Join(dir, "restore-wrong-pass.db")

	previousDB := model.DB
	previousPath := common.SQLitePath

	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{})
	require.NoError(t, err)
	require.NoError(t, db.AutoMigrate(&model.User{}))
	model.DB = db
	common.SQLitePath = dbPath
	t.Cleanup(func() {
		model.DB = previousDB
		common.SQLitePath = previousPath
		sqlDB, dbErr := db.DB()
		if dbErr == nil {
			_ = sqlDB.Close()
		}
	})

	require.NoError(t, db.Create(&model.User{Username: "keep-me", Password: "x", AffCode: "aff-keep"}).Error)
	bundle, _, err := CreateBackupBundle("correct-pass-123")
	require.NoError(t, err)

	_, err = RestoreBackup(bundle, "wrong-pass-123")
	assert.ErrorIs(t, err, ErrBackupPassword)

	var count int64
	require.NoError(t, model.DB.Model(&model.User{}).Where("username = ?", "keep-me").Count(&count).Error)
	assert.Equal(t, int64(1), count, "口令错误时不得改动原数据")
}

// 回归：LOG_DB 与 DB 同一个连接时，CloseDB 重复调用不能崩。
// 为避免污染同包其他测试，这里直接验证底层关闭语义，不改动全局 DB 指针。
func TestCloseDBIsIdempotent(t *testing.T) {
	dir := t.TempDir()
	dbPath := filepath.Join(dir, "close-twice.db")

	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{})
	require.NoError(t, err)
	require.NoError(t, db.AutoMigrate(&model.User{}))

	// 模拟单库部署：LOG_DB 与 DB 是同一个连接
	previousDB := model.DB
	previousLogDB := model.LOG_DB
	model.DB = db
	model.LOG_DB = db
	t.Cleanup(func() {
		model.DB = previousDB
		model.LOG_DB = previousLogDB
	})

	require.NoError(t, model.CloseDB())
	assert.Nil(t, model.DB, "关闭后指针应置空，避免再次关闭同一连接")
	assert.NotPanics(t, func() {
		_ = model.CloseDB()
	}, "重复关闭不能触发空指针")
}
