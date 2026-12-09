package telegrambot

// 命令菜单定义
// 未绑定用户看到的（少）
var commandsUnbound = []BotCommand{
	{Command: "start", Description: "开始使用"},
	{Command: "bind", Description: "绑定账号（/bind 验证码）"},
	{Command: "help", Description: "查看帮助"},
}

// 已绑定用户看到的（完整）
var commandsBound = []BotCommand{
	{Command: "start", Description: "查看状态"},
	{Command: "help", Description: "查看全部命令"},
	{Command: "unbind", Description: "解除绑定"},
	{Command: "keys", Description: "密钥列表"},
	{Command: "newkey", Description: "创建密钥"},
	{Command: "copy", Description: "复制密钥（/copy id）"},
	{Command: "enable", Description: "启用密钥（/enable id）"},
	{Command: "disable", Description: "禁用密钥（/disable id）"},
	{Command: "delkey", Description: "删除密钥（/delkey id）"},
	{Command: "quota", Description: "查询余额"},
	{Command: "usage", Description: "查询用量"},
	{Command: "models", Description: "可用模型"},
	{Command: "checkin", Description: "每日签到"},
	{Command: "redeem", Description: "兑换码（/redeem 码）"},
	{Command: "cancel", Description: "取消当前操作"},
}

// deployCommands 部署命令菜单（用完整版，因为菜单是全局的）
func (b *Bot) deployCommands(c *client) error {
	return c.SetMyCommands(commandsBound)
}
