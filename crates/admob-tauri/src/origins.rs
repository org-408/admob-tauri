//! The origin(s) the page of the app is served from on Android.
//!
//! The Android plugin installs the native ad UI channel (`NativeUIProjection`) for the page's origin only, and the
//! engine requires that to happen before the WebView's first navigation. Tauri creates the WebView and calls
//! `Plugin.load(webView)` before it loads anything, so `webView.getUrl()` is still `null` there: the origin has to
//! come from the configuration. This follows how Tauri picks the URL a window loads
//! (`manager/webview.rs`, `manager/mod.rs` in the `tauri` crate).

use tauri::{
  utils::config::{Config, FrontendDist},
  Url, WebviewUrl,
};

/// What the origins depend on, read from the app's configuration
pub(crate) struct Inputs {
  /// `tauri dev` (`devUrl` is served instead of the bundled assets)
  pub dev: bool,
  pub dev_url: Option<Url>,
  /// `build > frontendDist` when it is a URL
  pub frontend_dist_url: Option<Url>,
  /// `app > androidTauriProtocolHostname`
  pub protocol_hostname: Option<String>,
  /// The URL and `useHttpsScheme` of every window in the configuration
  pub windows: Vec<(WebviewUrl, bool)>,
}

impl Inputs {
  pub fn from_config(config: &Config, dev: bool) -> Self {
    // `androidTauriProtocolHostname` only exists in newer Tauri 2 releases, so it is read from the serialized config
    let protocol_hostname = serde_json::to_value(&config.app).ok().and_then(|app| {
      app
        .get("androidTauriProtocolHostname")
        .and_then(|v| v.as_str().map(str::to_owned))
    });
    Self {
      dev,
      dev_url: config.build.dev_url.clone(),
      frontend_dist_url: match &config.build.frontend_dist {
        Some(FrontendDist::Url(url)) => Some(url.clone()),
        _ => None,
      },
      protocol_hostname,
      windows: config
        .app
        .windows
        .iter()
        .map(|w| (w.url.clone(), w.use_https_scheme))
        .collect(),
    }
  }
}

/// `scheme://host[:port]` of a URL, only for `http` and `https`
fn origin_of(url: &Url) -> Option<String> {
  matches!(url.scheme(), "http" | "https").then(|| url.origin().ascii_serialization())
}

fn is_local_network(url: &Url) -> bool {
  match url.host_str() {
    // an IPv6 host comes bracketed
    Some(host) => {
      host == "localhost" || host.starts_with('[') || host.parse::<std::net::Ipv4Addr>().is_ok()
    }
    None => false,
  }
}

/// Where `tauri://localhost` is served on Android
fn protocol_origin(inputs: &Inputs, https: bool) -> String {
  match &inputs.protocol_hostname {
    Some(hostname) => format!("https://{hostname}"),
    None => format!("{}://tauri.localhost", if https { "https" } else { "http" }),
  }
}

/// The origins of the pages the configured windows load, and of a window created at run time with the defaults
/// (`WebviewUrl::App`, `useHttpsScheme: false`). Sorted and without duplicates.
pub(crate) fn app_origins(inputs: &Inputs) -> Vec<String> {
  let base = if inputs.dev {
    inputs.dev_url.as_ref()
  } else {
    inputs.frontend_dist_url.as_ref()
  };
  // In `tauri dev` on mobile a dev server on the local network is proxied through the Tauri protocol
  let proxied = |url: &Url| inputs.dev && is_local_network(url);
  let app_origin = |https: bool| match base {
    Some(url) if !proxied(url) => origin_of(url),
    _ => Some(protocol_origin(inputs, https)),
  };

  let mut origins: Vec<String> = Vec::new();
  let windows =
    std::iter::once((WebviewUrl::default(), false)).chain(inputs.windows.iter().cloned());
  for (url, https) in windows {
    let origin = match &url {
      WebviewUrl::App(_) => app_origin(https),
      WebviewUrl::External(url) => match base {
        Some(base) if proxied(url) && base.make_relative(url).is_some() => {
          Some(protocol_origin(inputs, https))
        }
        _ => origin_of(url),
      },
      WebviewUrl::CustomProtocol(url) => origin_of(url),
      _ => None,
    };
    origins.extend(origin);
  }
  origins.sort();
  origins.dedup();
  origins
}

#[cfg(test)]
mod tests {
  use super::*;

  fn url(s: &str) -> Url {
    Url::parse(s).unwrap()
  }

  fn inputs() -> Inputs {
    Inputs {
      dev: false,
      dev_url: None,
      frontend_dist_url: None,
      protocol_hostname: None,
      windows: vec![],
    }
  }

  #[test]
  fn release_build_serves_the_tauri_protocol_over_http() {
    assert_eq!(app_origins(&inputs()), ["http://tauri.localhost"]);
  }

  #[test]
  fn use_https_scheme_adds_the_https_origin() {
    let mut i = inputs();
    i.windows = vec![(WebviewUrl::default(), true)];
    assert_eq!(
      app_origins(&i),
      ["http://tauri.localhost", "https://tauri.localhost"]
    );
  }

  #[test]
  fn custom_protocol_hostname_replaces_tauri_localhost() {
    let mut i = inputs();
    i.protocol_hostname = Some("app.example.com".into());
    assert_eq!(app_origins(&i), ["https://app.example.com"]);
  }

  #[test]
  fn local_dev_server_is_proxied_through_the_tauri_protocol() {
    let mut i = inputs();
    i.dev = true;
    i.dev_url = Some(url("http://192.168.0.5:1420"));
    assert_eq!(app_origins(&i), ["http://tauri.localhost"]);
  }

  #[test]
  fn remote_dev_server_keeps_its_own_origin() {
    let mut i = inputs();
    i.dev = true;
    i.dev_url = Some(url("https://dev.example.com:8443/app"));
    assert_eq!(app_origins(&i), ["https://dev.example.com:8443"]);
  }

  #[test]
  fn frontend_dist_url_is_used_in_release_only() {
    let mut i = inputs();
    i.frontend_dist_url = Some(url("https://example.com/web/"));
    assert_eq!(app_origins(&i), ["https://example.com"]);
    i.dev = true;
    assert_eq!(app_origins(&i), ["http://tauri.localhost"]);
  }

  #[test]
  fn external_window_urls_contribute_their_origin_only() {
    let mut i = inputs();
    i.windows = vec![
      (
        WebviewUrl::External(url("https://example.org/a/b?c=1#d")),
        false,
      ),
      (WebviewUrl::External(url("tauri://localhost/x")), false),
    ];
    assert_eq!(
      app_origins(&i),
      ["http://tauri.localhost", "https://example.org"]
    );
  }
}
