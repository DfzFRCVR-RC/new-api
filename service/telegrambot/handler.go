package telegrambot

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/system_setting"
)

var (
	errNoToken = errors.New("telegram bot token is empty")
)

// handleMessage 命令分发
func (b *Bot) handleMessage(ctx context.Context, msg *Message) {
	if msg.From == nil || msg.Chat == nil {
		return
	}
	if msg.From.IsBot {
		return
	}

	text := strings.TrimSpace(msg.Text)
	chatId := msg.Chat.Id
	tgId := msg.From.Id

	cfg := system_setting.GetTelegramBotSettings()

	// 查绑定
	link, _ := model.GetTelegramBotLinkByTelegramId(tgId)
	bound := link != nil

	// 未绑定 + 未开放 → 什么都不做（只回一句）
	if !bound && !cfg.Public {
		b.reply(chatId, "本机器人未开放。")
		return
	}

	// 非命令消息（交互式会话）
	if !strings.HasPrefix(text, "/") {
		b.handleSessionInput(ctx, chatId, tgId, text, bound)
		return
	}

	// 拆命令
	parts := strings.Fields(text)
	cmd := strings.ToLower(strings.TrimPrefix(parts[0], "/"))
	// 去掉 @botname 后缀
	if idx := strings.Index(cmd, "@"); idx > 0 {
		cmd = cmd[:idx]
	}
	args := parts[1:]

	switch cmd {
	case "start":
		b.cmdStart(chatId, tgId, msg.From, bound)
	case "help":
		b.cmdHelp(chatId, bound)
	case "bind":
		b.cmdBind(chatId, tgId, msg.From, bound, args)
	case "unbind":
		b.cmdUnbind(chatId, tgId, bound)
	case "cancel":
		model.ClearTelegramBotSession(chatId)
		b.reply(chatId, "已取消当前操作。")
	case "keys":
		b.requireBound(chatId, bound, func() { b.cmdKeys(chatId, link.UserId) })
	case "newkey":
		b.requireBound(chatId, bound, func() { b.cmdNewKey(chatId, link.UserId) })
	case "copy":
		b.requireBound(chatId, bound, func() { b.cmdCopy(chatId, link.UserId, args) })
	case "enable":
		b.requireBound(chatId, bound, func() { b.cmdEnable(chatId, link.UserId, args) })
	case "disable":
		b.requireBound(chatId, bound, func() { b.cmdDisable(chatId, link.UserId, args) })
	case "delkey":
		b.requireBound(chatId, bound, func() { b.cmdDelKey(chatId, link.UserId, args) })
	case "quota":
		b.requireBound(chatId, bound, func() { b.cmdQuota(chatId, link.UserId) })
	case "usage":
		b.requireBound(chatId, bound, func() { b.cmdUsage(chatId, link.UserId) })
	case "models":
		b.cmdModels(chatId)
	case "checkin":
		b.requireBound(chatId, bound, func() { b.cmdCheckin(chatId, link.UserId) })
	case "redeem":
		b.requireBound(chatId, bound, func() { b.cmdRedeem(chatId, link.UserId, args) })
	default:
		if !bound {
			b.reply(chatId, "请先使用 /bind 绑定账号。")
			return
		}
		b.reply(chatId, "未知命令。发送 /help 查看可用命令。")
	}
}

// reply 发送消息
func (b *Bot) reply(chatId int64, text string) {
	b.mu.Lock()
	c := b.client
	b.mu.Unlock()
	if c == nil {
		return
	}
	if err := c.SendMessage(chatId, text); err != nil {
		common.SysLog("[telegram-bot] send failed: " + err.Error())
	}
}

// cmdStart 首次进入
func (b *Bot) cmdStart(chatId int64, tgId int64, from *User, bound bool) {
	cfg := system_setting.GetTelegramBotSettings()

	if bound {
		b.reply(chatId, fmt.Sprintf(
			"你好，%s。\n\n你已绑定账号。\n发送 /help 查看可用命令。",
			from.FirstName,
		))
		return
	}

	if !cfg.Public {
		b.reply(chatId, "本机器人未开放。")
		return
	}

	b.reply(chatId, fmt.Sprintf(
		"你好，%s。\n\n"+
			"使用本机器人需要先绑定账号。\n\n"+
			"<b>方式一：验证码绑定</b>\n"+
			"1. 在网页端登录你的账号\n"+
			"2. 打开「个人设置 → Telegram 绑定」\n"+
			"3. 网页会显示一个验证码\n"+
			"4. 在这里发送：<code>/bind 验证码</code>\n\n"+
			"<b>方式二：直接发送验证码</b>\n"+
			"直接发送网页上的 6 位验证码即可。",
		from.FirstName,
	))
}

// cmdHelp 帮助
func (b *Bot) cmdHelp(chatId int64, bound bool) {
	if !bound {
		b.reply(chatId, "可用命令：\n/start 开始\n/bind <验证码> 绑定账号\n/help 帮助")
		return
	}
	b.reply(chatId, `可用命令：

<b>账号</b>
/start    查看状态
/unbind   解除绑定
/help     本帮助

<b>密钥</b>
/keys     密钥列表
/newkey   创建密钥
/copy &lt;id&gt;  复制密钥
/enable &lt;id&gt;   启用
/disable &lt;id&gt;  禁用
/delkey &lt;id&gt;   删除

<b>查询</b>
/quota    余额
/usage    用量
/models   模型列表

<b>其他</b>
/checkin  签到
/redeem &lt;码&gt;  兑换
/cancel   取消当前操作`)
}

// cmdBind 绑定
func (b *Bot) cmdBind(chatId int64, tgId int64, from *User, bound bool, args []string) {
	if bound {
		b.reply(chatId, "你已经绑定过账号了。如需换绑，请先 /unbind。")
		return
	}
	if len(args) == 0 {
		b.reply(chatId, "用法：/bind <验证码>\n\n请先到网页端「个人设置 → Telegram 绑定」获取验证码。")
		return
	}
	b.doBind(chatId, tgId, from, args[0])
}

// doBind 执行绑定
func (b *Bot) doBind(chatId int64, tgId int64, from *User, code string) {
	code = strings.TrimSpace(code)
	if len(code) != 6 {
		b.reply(chatId, "验证码格式不对，应该是 6 位数字。")
		return
	}

	row, err := model.ConsumeTelegramLoginCode(code)
	if err != nil {
		b.reply(chatId, "验证码无效或已过期，请重新获取。")
		return
	}

	// 检查该用户是否已绑定其他 TG
	if exist, _ := model.GetTelegramBotLinkByUserId(row.UserId); exist != nil {
		b.reply(chatId, "该账号已绑定其他 Telegram，请先在网页端解绑。")
		return
	}

	link := &model.TelegramBotLink{
		UserId:     row.UserId,
		TelegramId: tgId,
		Username:   from.Username,
		FirstName:  from.FirstName,
	}
	if err := model.UpsertTelegramBotLink(link); err != nil {
		b.reply(chatId, "绑定失败，请稍后再试。")
		return
	}

	user, _ := model.GetUserById(row.UserId, false)
	name := "用户"
	if user != nil {
		name = user.Username
	}
	b.reply(chatId, fmt.Sprintf("绑定成功！\n\n账号：<code>%s</code>\n\n发送 /help 查看可用命令。", name))
}

// cmdUnbind 解绑
func (b *Bot) cmdUnbind(chatId int64, tgId int64, bound bool) {
	if !bound {
		b.reply(chatId, "你还没有绑定账号。")
		return
	}
	link, err := model.GetTelegramBotLinkByTelegramId(tgId)
	if err != nil {
		b.reply(chatId, "查询绑定失败。")
		return
	}
	if err := model.DeleteTelegramBotLink(link.UserId); err != nil {
		b.reply(chatId, "解绑失败，请稍后再试。")
		return
	}
	b.reply(chatId, "已解除绑定。\n\n如需重新绑定，请到网页端获取验证码。")
}

// handleSessionInput 交互式会话输入（第 1 期暂空）
func (b *Bot) handleSessionInput(ctx context.Context, chatId int64, tgId int64, text string, bound bool) {
	if !bound {
		b.reply(chatId, "请先使用 /bind 绑定账号。")
		return
	}
	// 第 1 期不做交互式流程
	b.reply(chatId, "发送 /help 查看可用命令。")
}

// requireBound 已绑定才执行
func (b *Bot) requireBound(chatId int64, bound bool, fn func()) {
	if !bound {
		b.reply(chatId, "请先使用 /bind 绑定账号。")
		return
	}
	fn()
}
