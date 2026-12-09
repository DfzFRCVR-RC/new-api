package telegrambot

import (
	"context"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/system_setting"
)

// Bot 机器人实例
type Bot struct {
	mu      sync.Mutex
	running bool
	cancel  context.CancelFunc
	client  *client
	me      *User
}

var (
	instance *Bot
	once     sync.Once
)

// Get 取全局实例
func Get() *Bot {
	once.Do(func() {
		instance = &Bot{}
	})
	return instance
}

// Status 当前运行状态
type Status struct {
	Running  bool   `json:"running"`
	Username string `json:"username"`
	Error    string `json:"error"`
}

// GetStatus 查状态
func (b *Bot) GetStatus() Status {
	b.mu.Lock()
	defer b.mu.Unlock()
	s := Status{Running: b.running}
	if b.me != nil {
		s.Username = b.me.Username
	}
	return s
}

// Start 启动机器人
func (b *Bot) Start() error {
	b.mu.Lock()
	defer b.mu.Unlock()

	if b.running {
		return nil
	}

	cfg := system_setting.GetTelegramBotSettings()
	if !cfg.Enabled {
		return nil
	}
	token := strings.TrimSpace(cfg.Token)
	if token == "" {
		return errNoToken
	}

	c := newClient(token)
	me, err := c.GetMe()
	if err != nil {
		return err
	}

	ctx, cancel := context.WithCancel(context.Background())
	b.client = c
	b.me = me
	b.cancel = cancel
	b.running = true

	// 自动部署命令菜单
	if err := b.deployCommands(c); err != nil {
		common.SysLog("[telegram-bot] deploy commands failed: " + err.Error())
	} else {
		common.SysLog("[telegram-bot] commands deployed")
	}

	go b.loop(ctx)

	common.SysLog("[telegram-bot] started as @" + me.Username)
	return nil
}

// Stop 停止机器人
func (b *Bot) Stop() {
	b.mu.Lock()
	defer b.mu.Unlock()

	if !b.running {
		return
	}
	if b.cancel != nil {
		b.cancel()
	}
	b.running = false
	b.client = nil
	common.SysLog("[telegram-bot] stopped")
}

// Restart 重启（配置变更后调用）
func (b *Bot) Restart() error {
	b.Stop()
	time.Sleep(500 * time.Millisecond)
	return b.Start()
}

// loop 长轮询主循环
func (b *Bot) loop(ctx context.Context) {
	var offset int64

	for {
		select {
		case <-ctx.Done():
			return
		default:
		}

		b.mu.Lock()
		c := b.client
		b.mu.Unlock()
		if c == nil {
			return
		}

		updates, err := c.GetUpdates(offset, 30)
		if err != nil {
			// 网络错误：等 3 秒重试
			select {
			case <-ctx.Done():
				return
			case <-time.After(3 * time.Second):
			}
			continue
		}

		for _, u := range updates {
			if u.UpdateId >= offset {
				offset = u.UpdateId + 1
			}
			if u.Message != nil {
				b.handleMessage(ctx, u.Message)
			}
		}
	}
}

// IsRunning 是否运行中
func (b *Bot) IsRunning() bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.running
}

// SendToChat 主动发送消息到指定 chat
func (b *Bot) SendToChat(chatId int64, text string) error {
	b.mu.Lock()
	c := b.client
	b.mu.Unlock()
	if c == nil {
		return errNoToken
	}
	return c.SendMessage(chatId, text)
}
