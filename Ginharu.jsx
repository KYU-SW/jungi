"use client";
import { useEffect, useRef, useState } from "react";
import {
  AppContext,
  Avatar,
  Brand,
  Icon,
  NavIcon,
  areas,
  go,
  request,
} from "./shared";
import { Auth, Profile, Settings } from "./Account";
import Home from "./Home";
import { Chat, Social } from "./SocialChat";
import Market from "./Market";
import Care from "./Care";

function locationRoute() {
  return location.hash.slice(1).replace(/^\/+/, "") || "home";
}
export default function Ginharu() {
  const [user, setAccount] = useState(null),
    [ready, setReady] = useState(false),
    [route, setRoute] = useState("home"),
    [notice, setNotice] = useState(""),
    [toast, setToast] = useState(""),
    [savingPrefs, setSavingPrefs] = useState(false);
  const prefs = user?.prefs || {large:false, contrast:false};
  const timer = useRef(null);
  const previousRoute=useRef('');
  useEffect(()=>{
    if(!ready)return;
    if(previousRoute.current && previousRoute.current!==route){
      const target=document.querySelector('main h1, main');
      if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
    }
    previousRoute.current=route;
  },[ready, route]);
  function setUser(next) {
    window.__ginActor = next?.id || "";
    setAccount(next);
  }
  function notify(msg) {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3300);
  }
  useEffect(() => {
    let live = true;
    const change = () => {
      setRoute(locationRoute());
      window.scrollTo(0, 0);
    };
    change();
    window.addEventListener("hashchange", change);
    window.addEventListener("popstate", change);
    window.addEventListener("gin:navigate", change);
    const expired = () => {
      setUser(null);
      go("login", true);
      setNotice("로그인이 만료됐어요. 다시 로그인해 주세요.");
    };
    window.addEventListener("gin:expired", expired);
    async function boot() {
      try {
        let d = await request("me");
        if (!live) return;
        if (live) setUser(d.user);
      } catch (e) {
        if (live) setNotice(e.message);
      } finally {
        if (live) setReady(true);
      }
    }
    boot();
    const sync = () => {
      if (document.visibilityState === "visible")
        request("me")
          .then((d) => {
            if (live) {
              setUser(d.user);
            }
          })
          .catch(() => {});
    };
    document.addEventListener("visibilitychange", sync);
    return () => {
      live = false;
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("hashchange", change);
      window.removeEventListener("popstate", change);
      window.removeEventListener("gin:navigate", change);
      window.removeEventListener("gin:expired", expired);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.font = prefs.large ? "large" : "normal";
    document.documentElement.dataset.contrast = prefs.contrast
      ? "high"
      : "normal";
  }, [prefs]);
  async function savePrefs(next) {
    if (!user || savingPrefs) return;
    const actor = user.id;
    setSavingPrefs(true);
    try {
      const saved = await request("settings", next);
      setAccount(current => current?.id === actor ? {...current, prefs:saved} : current);
    } catch (error) {
      notify(error.message);
    } finally {
      setSavingPrefs(false);
    }
  }
  async function start(path, d) {
    const r = await request(path, d);
    setNotice("");
    setUser(r.user);
    if(path==="auth/signup")notify("설정에서 계정 복구키를 발급해 보관하세요.");
    go("home", true);
    setRoute("home");
    window.scrollTo(0, 0);
  }
  async function logOut(to) {
    try {
      await request("auth/logout", {});
      setUser(null);
      setNotice("");
      go(to || "login", true);
    } catch (e) {
      notify(e.message);
    }
  }
  const [area, part] = route.split("/"),
    context = { user, setUser, start, logOut, prefs, savePrefs, savingPrefs, notify };
  const page =
    area === "social" ? (
      <Social part={part} />
    ) : area === "chat" ? (
      <Chat part={part} />
    ) : area === "market" ? (
      <Market part={part} />
    ) : area === "care" ? (
      <Care part={part} />
    ) : area === "settings" ? (
      <Settings />
    ) : area === "profile" ? (
      <Profile />
    ) : (
      <Home />
    );
  function nav(e, k) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(k, areas.some(([n]) => n === area) && !part);
  }
  return (
    <AppContext.Provider value={context}>
      <a
        href="#content"
        className="skip"
        onClick={(e) => {
          e.preventDefault();
          const el = document.getElementById("content")||document.querySelector("main");
          el?.setAttribute("tabindex", "-1");
          el?.focus();
        }}
      >
        본문으로 건너뛰기
      </a>
      <header className="mast">
        <div className="mast-inner">
          <a
            href={user ? "#home" : "#login"}
            aria-label="긴하루 홈"
            className="brand-link"
          >
            <Brand />
          </a>
          {user && (
            <div className="header-actions">
              <a
                className="profile-link"
                href="#profile"
                aria-label="내 프로필"
              >
                <Avatar user={user} size={33} />
              </a>
              <a className="iconbtn" href="#settings" aria-label="설정">
                <Icon name="settings" size={24} />
              </a>
            </div>
          )}
        </div>
      </header>
      {!ready ? (
        <main className="inside loading-entry" aria-live="polite">
          긴하루를 여는 중…
        </main>
      ) : !user ? (
        <Auth signup={area === "signup"} start={start} notice={notice} />
      ) : (
        <div key={user.id} className="appbody">
          {page}
        </div>
      )}
      {user && (
        <nav className="dock" aria-label="주 메뉴">
          {areas.map(([k, t]) => (
            <a
              key={k}
              href={"#" + k}
              onClick={(e) => nav(e, k)}
              className={"nav-" + k + (area === k ? " current" : "")}
              aria-current={area === k ? "page" : undefined}
            >
              <NavIcon name={k} />
              <strong>{t}</strong>
            </a>
          ))}
        </nav>
      )}
      <div className={"toast" + (toast ? " show" : "")} role="status">
        {toast}
      </div>
    </AppContext.Provider>
  );
}
