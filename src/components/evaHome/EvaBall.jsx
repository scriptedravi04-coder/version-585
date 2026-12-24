import React, { useEffect, useRef } from "react";
import { startEva } from "./evaFace";
import { reducedMotion } from "./grassWind";

export default function EvaBall({ size = 224, style = null }) {
  const cv = useRef(null);
  useEffect(() => {
    if (!cv.current || import.meta.env.MODE === "test") return undefined;
    return startEva(cv.current, size, { still: reducedMotion() });
  }, [size]);
  return <canvas ref={cv} role="img" aria-label="Eva" data-testid="eva-ball" style={{ display: "block", width: size, height: size, ...style }} />;
}
