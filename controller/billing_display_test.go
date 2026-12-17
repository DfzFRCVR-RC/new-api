package controller

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func setupBillingDisplayContext(t *testing.T, quota float64, usedQuota float64) (*gin.Context, *httptest.ResponseRecorder) {
	t.Helper()
	modelManagementDB(t, "sqlite", "")
	require.NoError(t, model.DB.AutoMigrate(&model.Token{}, &model.Log{}))

	user := &model.User{
		Username: "billing-display-user",
		Quota:    quota,
		Status:   common.UserStatusEnabled,
		Group:    "default",
	}
	require.NoError(t, model.DB.Create(user).Error)
	require.NoError(t, model.DB.Model(&model.User{}).Where("id = ?", user.Id).Update("used_quota", usedQuota).Error)

	previousDisplayTokenStat := common.DisplayTokenStatEnabled
	previousQuotaPerUnit := common.QuotaPerUnit
	previousGeneral := *operation_setting.GetGeneralSetting()
	previousUSDExchangeRate := operation_setting.USDExchangeRate
	t.Cleanup(func() {
		common.DisplayTokenStatEnabled = previousDisplayTokenStat
		common.QuotaPerUnit = previousQuotaPerUnit
		*operation_setting.GetGeneralSetting() = previousGeneral
		operation_setting.USDExchangeRate = previousUSDExchangeRate
	})
	common.DisplayTokenStatEnabled = false
	common.QuotaPerUnit = 1
	operation_setting.USDExchangeRate = 7.3

	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)
	ctx.Request = httptest.NewRequest(http.MethodGet, "/v1/dashboard/billing/subscription", nil)
	ctx.Set("id", user.Id)
	return ctx, recorder
}

func decodeSubscription(t *testing.T, ctx *gin.Context, recorder *httptest.ResponseRecorder) OpenAISubscriptionResponse {
	t.Helper()
	GetSubscription(ctx)
	var response OpenAISubscriptionResponse
	require.NoError(t, json.Unmarshal(recorder.Body.Bytes(), &response))
	return response
}

func TestGetSubscriptionUsesCustomCurrencyRate(t *testing.T) {
	ctx, recorder := setupBillingDisplayContext(t, 53204, 0)
	general := operation_setting.GetGeneralSetting()
	general.QuotaDisplayType = operation_setting.QuotaDisplayTypeCustom
	general.CustomCurrencySymbol = "喵"
	general.CustomCurrencyExchangeRate = 10

	response := decodeSubscription(t, ctx, recorder)
	// Site display shows quota * custom rate (53204 * 10 = 532040).
	assert.Equal(t, float64(532040), response.HardLimitUSD)
	assert.Equal(t, float64(532040), response.SoftLimitUSD)
	assert.Equal(t, float64(532040), response.SystemHardLimitUSD)
}

func TestGetSubscriptionDisplayTypes(t *testing.T) {
	cases := []struct {
		name     string
		display  string
		rate     float64
		expected float64
	}{
		{name: "usd", display: operation_setting.QuotaDisplayTypeUSD, rate: 1, expected: 53204},
		{name: "cny", display: operation_setting.QuotaDisplayTypeCNY, rate: 7.3, expected: 53204 * 7.3},
		{name: "custom", display: operation_setting.QuotaDisplayTypeCustom, rate: 10, expected: 532040},
		{name: "tokens", display: operation_setting.QuotaDisplayTypeTokens, rate: 1, expected: 53204},
	}
	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			ctx, recorder := setupBillingDisplayContext(t, 53204, 0)
			general := operation_setting.GetGeneralSetting()
			general.QuotaDisplayType = testCase.display
			general.CustomCurrencyExchangeRate = testCase.rate

			response := decodeSubscription(t, ctx, recorder)
			assert.InDelta(t, testCase.expected, response.HardLimitUSD, 0.0001)
		})
	}
}
