package telegrambot

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

const apiBase = "https://api.telegram.org/bot"

// Update Telegram 更新对象（精简）
type Update struct {
	UpdateId int64    `json:"update_id"`
	Message  *Message `json:"message"`
}

// Message Telegram 消息
type Message struct {
	MessageId int64  `json:"message_id"`
	From      *User  `json:"from"`
	Chat      *Chat  `json:"chat"`
	Text      string `json:"text"`
}

// User Telegram 用户
type User struct {
	Id        int64  `json:"id"`
	IsBot     bool   `json:"is_bot"`
	FirstName string `json:"first_name"`
	Username  string `json:"username"`
}

// Chat Telegram 会话
type Chat struct {
	Id   int64  `json:"id"`
	Type string `json:"type"`
}

type apiResponse struct {
	Ok          bool            `json:"ok"`
	Result      json.RawMessage `json:"result"`
	Description string          `json:"description"`
}

// client 简单 HTTP 客户端
type client struct {
	token string
	http  *http.Client
}

func newClient(token string) *client {
	return &client{
		token: token,
		http:  &http.Client{Timeout: 60 * time.Second},
	}
}

func (c *client) call(method string, payload any, out any) error {
	url := fmt.Sprintf("%s%s/%s", apiBase, c.token, method)

	var body io.Reader
	if payload != nil {
		b, err := json.Marshal(payload)
		if err != nil {
			return err
		}
		body = bytes.NewReader(b)
	}

	req, err := http.NewRequest(http.MethodPost, url, body)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return err
	}

	var r apiResponse
	if err := json.Unmarshal(raw, &r); err != nil {
		return err
	}
	if !r.Ok {
		return fmt.Errorf("telegram api error: %s", r.Description)
	}
	if out != nil && len(r.Result) > 0 {
		return json.Unmarshal(r.Result, out)
	}
	return nil
}

// GetMe 校验 token
func (c *client) GetMe() (*User, error) {
	var u User
	if err := c.call("getMe", nil, &u); err != nil {
		return nil, err
	}
	return &u, nil
}

// GetUpdates 长轮询
func (c *client) GetUpdates(offset int64, timeout int) ([]Update, error) {
	payload := map[string]any{
		"offset":          offset,
		"timeout":         timeout,
		"allowed_updates": []string{"message"},
	}
	var updates []Update
	if err := c.call("getUpdates", payload, &updates); err != nil {
		return nil, err
	}
	return updates, nil
}

// SendMessage 发送消息
func (c *client) SendMessage(chatId int64, text string) error {
	payload := map[string]any{
		"chat_id":    chatId,
		"text":       text,
		"parse_mode": "HTML",
	}
	return c.call("sendMessage", payload, nil)
}

// BotCommand Telegram 命令菜单项
type BotCommand struct {
	Command     string `json:"command"`
	Description string `json:"description"`
}

// SetMyCommands 设置机器人命令菜单
func (c *client) SetMyCommands(cmds []BotCommand) error {
	return c.call("setMyCommands", map[string]any{"commands": cmds}, nil)
}

// DeleteMyCommands 清空命令菜单
func (c *client) DeleteMyCommands() error {
	return c.call("deleteMyCommands", nil, nil)
}
