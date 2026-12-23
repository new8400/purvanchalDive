import { useEffect, useRef } from "react";

export default function GoogleSignIn({ onCredential, onError }) {
  const buttonRef = useRef(null);
  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) { onError?.("Google sign-in is not configured yet."); return; }
    let cancelled = false;
    const render = () => {
      if (cancelled || !window.google?.accounts?.id || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: response => response.credential ? onCredential(response.credential) : onError?.("Google sign-in was not completed."),
      });
      buttonRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(buttonRef.current, { theme: "outline", size: "large", shape: "pill", text: "continue_with", width: 280 });
    };
    if (window.google?.accounts?.id) render();
    else {
      let script = document.querySelector('script[data-google-identity="true"]');
      if (!script) {
        script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true; script.defer = true; script.dataset.googleIdentity = "true";
        document.head.appendChild(script);
      }
      script.addEventListener("load", render);
      return () => { cancelled = true; script.removeEventListener("load", render); };
    }
    return () => { cancelled = true; };
  }, [onCredential, onError]);
  return <div className="google-signin-wrap"><div ref={buttonRef}/></div>;
}
