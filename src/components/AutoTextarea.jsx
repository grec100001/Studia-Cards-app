import { forwardRef, useLayoutEffect, useRef } from "react";

// Keep all text visible, including on browsers without CSS field-sizing.
const AutoTextarea = forwardRef(function AutoTextarea({ value, className = "", ...props }, forwardedRef) {
  const ref = useRef(null);
  const resize = () => {
    const element = ref.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = Math.ceil(element.scrollHeight + element.offsetHeight - element.clientHeight) + "px";
  };
  useLayoutEffect(resize, [value]);
  useLayoutEffect(() => {
    let width = ref.current?.clientWidth;
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
      if (ref.current && width !== ref.current.clientWidth) {
        width = ref.current.clientWidth;
        resize();
      }
    }) : null;
    if (ref.current) observer?.observe(ref.current);
    window.addEventListener("resize", resize);
    return () => { observer?.disconnect(); window.removeEventListener("resize", resize); };
  }, []);
  return <textarea {...props} value={value} ref={node => {
    ref.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  }} className={className + " auto-textarea"} />;
});
export default AutoTextarea;
