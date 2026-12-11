"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function ScrollRevealProvider() {
  const pathname = usePathname();

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const mainEl = document.querySelector("main");
    if (!mainEl) return;

    const selector = "section, .grid > *, main > div > div";

    const revealImmediately = (el: Element) => {
      el.classList.add("scroll-reveal-item", "scroll-revealed");
    };

    let observer: IntersectionObserver | null = null;
    let mutationObserver: MutationObserver | null = null;

    const rafId = window.requestAnimationFrame(() => {
      if (prefersReduced || typeof IntersectionObserver === "undefined") {
        mainEl.querySelectorAll(selector).forEach(revealImmediately);
        return;
      }

      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add("scroll-revealed");
              observer?.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
      );

      const registerElements = () => {
        const elements = mainEl.querySelectorAll(selector);
        elements.forEach((el) => {
          if (el.classList.contains("scroll-revealed")) return;
          el.classList.add("scroll-reveal-item");
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.95) {
            el.classList.add("scroll-revealed");
          } else {
            observer?.observe(el);
          }
        });
      };

      registerElements();

      mutationObserver = new MutationObserver(() => {
        registerElements();
      });
      mutationObserver.observe(mainEl, { childList: true, subtree: true });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [pathname]);

  return null;
}
