package telegrambot

import (
	"fmt"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
)

// cmdKeys 密钥列表
func (b *Bot) cmdKeys(chatId int64, userId int) {
	tokens, err := model.GetAllUserTokens(userId, 0, 20)
	if err != nil {
		b.reply(chatId, "查询密钥失败。")
		return
	}
	if len(tokens) == 0 {
		b.reply(chatId, "你还没有密钥。\n发送 /newkey 创建。")
		return
	}

	var sb strings.Builder
	sb.WriteString(fmt.Sprintf("<b>你的密钥</b>（共 %d 个）\n\n", len(tokens)))
	for _, t := range tokens {
		status := "启用"
		if t.Status != common.TokenStatusEnabled {
			status = "禁用"
		}
		used := float64(t.UsedQuota)
		sb.WriteString(fmt.Sprintf(
			"<code>#%d</code> %s\n  状态：%s  已用：%s\n",
			t.Id, t.Name, status, formatQuotaShort(used),
		))
	}
	sb.WriteString("\n/copy &lt;id&gt; 复制 · /disable &lt;id&gt; 禁用")
	b.reply(chatId, sb.String())
}

// cmdCopy 复制密钥
func (b *Bot) cmdCopy(chatId int64, userId int, args []string) {
	id, ok := parseIdArg(args)
	if !ok {
		b.reply(chatId, "用法：/copy <密钥ID>")
		return
	}
	t, err := model.GetTokenByIds(id, userId)
	if err != nil {
		b.reply(chatId, "找不到该密钥。")
		return
	}
	full := "sk-" + t.Key
	b.reply(chatId, fmt.Sprintf(
		"<b>%s</b>\n<code>%s</code>\n\n点击上方密钥即可复制。",
		t.Name, full,
	))
}

// cmdEnable 启用
func (b *Bot) cmdEnable(chatId int64, userId int, args []string) {
	b.setTokenStatus(chatId, userId, args, common.TokenStatusEnabled)
}

// cmdDisable 禁用
func (b *Bot) cmdDisable(chatId int64, userId int, args []string) {
	b.setTokenStatus(chatId, userId, args, common.TokenStatusDisabled)
}

func (b *Bot) setTokenStatus(chatId int64, userId int, args []string, status int) {
	id, ok := parseIdArg(args)
	if !ok {
		action := "启用"
		if status == common.TokenStatusDisabled {
			action = "禁用"
		}
		b.reply(chatId, fmt.Sprintf("用法：/%s <密钥ID>", action))
		return
	}
	t, err := model.GetTokenByIds(id, userId)
	if err != nil {
		b.reply(chatId, "找不到该密钥。")
		return
	}
	t.Status = status
	if err := t.Update(); err != nil {
		b.reply(chatId, "操作失败。")
		return
	}
	if status == common.TokenStatusEnabled {
		b.reply(chatId, fmt.Sprintf("已启用密钥 #%d（%s）", t.Id, t.Name))
	} else {
		b.reply(chatId, fmt.Sprintf("已禁用密钥 #%d（%s）", t.Id, t.Name))
	}
}

// cmdDelKey 删除
func (b *Bot) cmdDelKey(chatId int64, userId int, args []string) {
	id, ok := parseIdArg(args)
	if !ok {
		b.reply(chatId, "用法：/delkey <密钥ID>")
		return
	}
	if err := model.DeleteTokenById(id, userId); err != nil {
		b.reply(chatId, "删除失败，可能该密钥不存在。")
		return
	}
	b.reply(chatId, fmt.Sprintf("已删除密钥 #%d", id))
}

// cmdQuota 查余额
func (b *Bot) cmdQuota(chatId int64, userId int) {
	user, err := model.GetUserById(userId, false)
	if err != nil {
		b.reply(chatId, "查询失败。")
		return
	}
	b.reply(chatId, fmt.Sprintf(
		"<b>账户余额</b>\n\n"+
			"剩余：<b>%s</b>\n"+
			"已用：%s\n"+
			"请求数：%d",
		formatQuotaShort(float64(user.Quota)),
		formatQuotaShort(float64(user.UsedQuota)),
		user.RequestCount,
	))
}

// cmdUsage 用量
func (b *Bot) cmdUsage(chatId int64, userId int) {
	user, err := model.GetUserById(userId, false)
	if err != nil {
		b.reply(chatId, "查询失败。")
		return
	}
	b.reply(chatId, fmt.Sprintf(
		"<b>用量统计</b>\n\n"+
			"累计请求：%d 次\n"+
			"累计消耗：%s",
		user.RequestCount,
		formatQuotaShort(float64(user.UsedQuota)),
	))
}

// cmdCheckin 签到
func (b *Bot) cmdCheckin(chatId int64, userId int) {
	record, err := model.UserCheckin(userId)
	if err != nil {
		msg := err.Error()
		if strings.Contains(msg, "already") || strings.Contains(msg, "已") {
			b.reply(chatId, "今天已经签到过了。")
			return
		}
		b.reply(chatId, "签到失败："+msg)
		return
	}
	b.reply(chatId, fmt.Sprintf("签到成功！\n获得额度：%s", formatQuotaShort(float64(record.QuotaAwarded))))
}

// cmdModels 模型列表
func (b *Bot) cmdModels(chatId int64) {
	b.reply(chatId, "模型列表请到网页端「模型广场」查看。\n\nhttps://miaoapi.ciyo.kdns.fr/pricing")
}

// cmdRedeem 兑换码
func (b *Bot) cmdRedeem(chatId int64, userId int, args []string) {
	if len(args) == 0 {
		b.reply(chatId, "用法：/redeem <兑换码>")
		return
	}
	code := args[0]
	quota, err := model.Redeem(code, userId)
	if err != nil {
		b.reply(chatId, "兑换失败："+err.Error())
		return
	}
	b.reply(chatId, fmt.Sprintf("兑换成功！\n获得额度：%s", formatQuotaShort(float64(quota))))
}

// cmdNewKey 创建密钥（交互式，第 2 期先做简化版）
func (b *Bot) cmdNewKey(chatId int64, userId int) {
	sess := &model.TelegramBotSession{
		ChatId: chatId,
		UserId: userId,
		State:  "newkey.name",
		Payload: "{}",
	}
	if err := model.SaveTelegramBotSession(sess); err != nil {
		b.reply(chatId, "创建失败。")
		return
	}
	b.reply(chatId, "创建密钥\n\n请发送密钥名称（1-30 个字符）：\n\n发送 /cancel 取消")
}

// parseIdArg 解析 ID 参数
func parseIdArg(args []string) (int, bool) {
	if len(args) == 0 {
		return 0, false
	}
	var id int
	if _, err := fmt.Sscanf(args[0], "%d", &id); err != nil || id <= 0 {
		return 0, false
	}
	return id, true
}

// formatQuotaShort 格式化额度
func formatQuotaShort(q float64) string {
	if q >= 10000 {
		return fmt.Sprintf("%.2f 万", q/10000)
	}
	return fmt.Sprintf("%.2f", q)
}

// cmdConfirmNewKey 确认创建密钥
func (b *Bot) cmdConfirmNewKey(chatId int64, userId int) {
	sess, err := model.GetTelegramBotSession(chatId)
	if err != nil || sess == nil || sess.State != "newkey.confirm" {
		b.reply(chatId, "没有待确认的创建操作。")
		return
	}

	var payload map[string]any
	if err := common.Unmarshal([]byte(sess.Payload), &payload); err != nil {
		b.reply(chatId, "数据异常，请重新开始。")
		model.ClearTelegramBotSession(chatId)
		return
	}

	name, _ := payload["name"].(string)
	quota := 0
	if v, ok := payload["quota"].(float64); ok {
		quota = int(v)
	}
	days := 0
	if v, ok := payload["days"].(float64); ok {
		days = int(v)
	}

	key, err := common.GenerateKey()
	if err != nil {
		b.reply(chatId, "生成密钥失败。")
		return
	}

	token := &model.Token{
		UserId:         userId,
		Name:           name,
		Key:            key,
		Status:         common.TokenStatusEnabled,
		CreatedTime:    common.GetTimestamp(),
		AccessedTime:   common.GetTimestamp(),
		ExpiredTime:    -1,
		RemainQuota:    quota,
		UnlimitedQuota: quota == 0,
		Group:          "",
	}
	if days > 0 {
		token.ExpiredTime = common.GetTimestamp() + int64(days)*86400
	}
	if err := token.Insert(); err != nil {
		b.reply(chatId, "创建失败："+err.Error())
		return
	}

	model.ClearTelegramBotSession(chatId)
	b.reply(chatId, fmt.Sprintf(
		"创建成功！\n\n名称：%s\nID：<code>#%d</code>\n\n<code>sk-%s</code>\n\n点击上方密钥即可复制。",
		token.Name, token.Id, token.Key,
	))
}
