package authz

const (
	ResourceUsernameRequest = "username_request"
	ResourceAvatar          = "avatar"
)

var (
	UsernameRequestRead   = Permission{Resource: ResourceUsernameRequest, Action: ActionRead}
	UsernameRequestReview = Permission{Resource: ResourceUsernameRequest, Action: ActionOperate}
	UsernameRequestDirect = Permission{Resource: ResourceUsernameRequest, Action: ActionWrite}

	AvatarWrite = Permission{Resource: ResourceAvatar, Action: ActionWrite}
)

func init() {
	RegisterResource(ResourceDefinition{
		Resource: ResourceUsernameRequest,
		LabelKey: "用户名申请",
		Actions: []ActionDefinition{
			{
				Action:         ActionRead,
				LabelKey:       "查看用户名申请",
				DescriptionKey: "查看待审批的用户名修改申请列表。",
				DefaultRoles:   []string{BuiltInRoleAdmin},
			},
			{
				Action:         ActionOperate,
				LabelKey:       "审批用户名申请",
				DescriptionKey: "通过或拒绝用户提交的用户名修改申请。",
				DefaultRoles:   []string{BuiltInRoleAdmin},
			},
			{
				Action:         ActionWrite,
				LabelKey:       "直接修改用户名",
				DescriptionKey: "跳过审批流程，直接在用户列表中修改任意用户的用户名。",
				DefaultRoles:   []string{BuiltInRoleAdmin},
			},
		},
	})

	RegisterResource(ResourceDefinition{
		Resource: ResourceAvatar,
		LabelKey: "用户头像",
		Actions: []ActionDefinition{
			{
				Action:         ActionWrite,
				LabelKey:       "代改用户头像",
				DescriptionKey: "在用户列表中直接设置或清除任意用户的头像。",
				DefaultRoles:   []string{BuiltInRoleAdmin},
			},
		},
	})
}
