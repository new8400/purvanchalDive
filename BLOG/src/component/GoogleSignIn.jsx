import { useEffect, useRef } from "react";

export default function GoogleSignIn({ onCredential, onError }) {
  const buttonRef = useRef(null);
  const credentialHandler = useRef(onCredential);
  const errorHandler = useRef(onError);
  useEffect(() => { credentialHandler.current = onCredential; errorHandler.current = onError; }, [onCredential,onError]);
  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) { errorHandler.current?.("Google sign-in needs VITE_GOOGLE_CLIENT_ID configuration."); return; }
    let cancelled = false;
    const render = () => {
      if (cancelled || !window.google?.accounts?.id || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: response => response.credential ? credentialHandler.current?.(response.credential) : errorHandler.current?.("Google sign-in was not completed."),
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
      script.addEventListener("error", () => errorHandler.current?.("Google sign-in could not load."));
      return () => { cancelled = true; script.removeEventListener("load", render); };
    }
    return () => { cancelled = true; };
  }, []);
  return <div className="google-signin-wrap"><div ref={buttonRef}/></div>;
}
