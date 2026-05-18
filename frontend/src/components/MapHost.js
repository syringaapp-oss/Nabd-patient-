import React, { useRef, useEffect } from 'react';
import { Platform } from 'react-native';
import { WebView } from 'react-native-webview';

/**
 * Cross-platform map host that renders inline Leaflet HTML.
 *
 * - On native (iOS/Android) uses `react-native-webview`.
 * - On web falls back to a real <iframe srcdoc> because `react-native-webview`'s
 *   web shim does not render arbitrary inline HTML inside Expo web.
 *
 * Both expose:
 *   - `html` prop (string with self-contained Leaflet markup)
 *   - `onMessage` callback (compatible with WebView.onMessage signature)
 *   - `injectJavaScript(js)` imperative handle for live state updates
 */
const MapHostWeb = React.forwardRef(function MapHostWeb(props, ref) {
  const { html, onMessage } = props;
  const iframeRef = useRef(null);
  React.useImperativeHandle(ref, () => ({
    injectJavaScript: (js) => {
      try {
        const win = iframeRef.current?.contentWindow;
        if (win) win.eval(js);
      } catch {}
    },
  }));
  useEffect(() => {
    const handler = (ev) => {
      try {
        if (typeof ev.data === 'string' && ev.data.startsWith('{')) {
          onMessage && onMessage({ nativeEvent: { data: ev.data } });
        }
      } catch {}
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onMessage]);

  // Rewrite postMessage to also target window.parent on web.
  const webHtml = String(html).replace(
    'window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(msg));',
    "if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify(msg)); } else if (window.parent) { window.parent.postMessage(JSON.stringify(msg), '*'); }"
  );
  return React.createElement('iframe', {
    ref: iframeRef,
    srcDoc: webHtml,
    style: { border: 0, width: '100%', height: '100%', display: 'block' },
    title: 'map',
  });
});

const MapHostNative = React.forwardRef(function MapHostNative(props, ref) {
  const { html, onMessage, style, scrollEnabled = true } = props;
  return (
    <WebView
      ref={ref}
      source={{ html }}
      style={style}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      automaticallyAdjustContentInsets={false}
      scrollEnabled={scrollEnabled}
      onMessage={onMessage}
    />
  );
});

const MapHost = Platform.OS === 'web' ? MapHostWeb : MapHostNative;

export default MapHost;
