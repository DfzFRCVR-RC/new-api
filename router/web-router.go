package router

import (
	"embed"
	"net/http"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/controller"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/gin-contrib/gzip"
	"github.com/gin-gonic/gin"
)

// WebAssets holds the embedded dashboard frontend assets.
type WebAssets struct {
	BuildFS   embed.FS
	IndexPage []byte
}

func SetWebRouter(router *gin.Engine, assets WebAssets, pluginDispatcher gin.HandlerFunc) {
	frontendFS := common.EmbedFolder(assets.BuildFS, "web/dist")
	compress := gzip.Gzip(gzip.DefaultCompression)

	router.NoRoute(
		pluginDispatcher,
		middleware.RouteTag("web"),
		func(c *gin.Context) {
			// ServeFrontendFiles sends build files already compressed.
			if !frontendFS.Exists("/", c.Request.URL.Path) {
				compress(c)
			}
		},
		middleware.AccessTokenAudit(),
		middleware.GlobalWebRateLimit(frontendFS),
		middleware.Cache(),
		middleware.ServeFrontendFiles(frontendFS),
		func(c *gin.Context) {
			if strings.HasPrefix(c.Request.RequestURI, "/v1") || strings.HasPrefix(c.Request.RequestURI, "/api") || strings.HasPrefix(c.Request.RequestURI, "/assets") {
				controller.RelayNotFound(c)
				return
			}
			c.Header("Cache-Control", "no-cache")
			c.Data(http.StatusOK, "text/html; charset=utf-8", brandedIndexPage(assets.IndexPage))
		},
	)
}

// brandedIndexPage 把站点名、图标、描述直接写进返回的 HTML，
// 这样分享卡片、爬虫、任何提前读取拿到的都是真实信息，
// 而不是等前端 JavaScript 跑完才替换成 new API 的默认值。
func brandedIndexPage(raw []byte) []byte {
	name := strings.TrimSpace(common.SystemName)
	if name == "" {
		name = "New API"
	}
	html := string(raw)

	// <title> 与 og:title
	html = strings.Replace(html,
		"<title>New API</title>",
		"<title>"+htmlEscape(name)+"</title>", 1)
	html = strings.Replace(html,
		`<meta name="title" content="New API" />`,
		`<meta name="title" content="`+htmlEscape(name)+`" />`, 1)

	// 图标：站点配置了 Logo 就用它
	if logo := strings.TrimSpace(common.Logo); logo != "" {
		html = replaceIconLink(html, htmlEscape(logo))
	}

	return []byte(html)
}

// replaceIconLink 把第一个 favicon link 换成配置的图标
func replaceIconLink(html, logo string) string {
	marker := `<link rel="icon"`
	idx := strings.Index(html, marker)
	if idx < 0 {
		return html
	}
	end := strings.Index(html[idx:], ">")
	if end < 0 {
		return html
	}
	end += idx + 1
	return html[:idx] + `<link rel="icon" href="` + logo + `" />` + html[end:]
}

// htmlEscape 替换 HTML 文本里的敏感字符
func htmlEscape(s string) string {
	r := strings.NewReplacer(
		"&", "&amp;",
		"<", "&lt;",
		">", "&gt;",
		`"`, "&quot;",
		"'", "&#39;",
	)
	return r.Replace(s)
}

