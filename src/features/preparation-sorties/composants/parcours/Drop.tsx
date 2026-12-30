"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { Glide } from "./glide";
import { trailPoint } from "./Trail";

/**
 * La goutte posée sur l'étape ouverte. Sa place est celle du point, en CSS : au premier rendu et au redimensionnement
 * elle est juste sans calcul. Seul le trajet est animé, par un décalage qui suit la courbe des pointillés.
 */
export function Drop({ index }: { index: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const glide = useRef<Glide | null>(null);
  const shown = useRef(index);

  useLayoutEffect(() => {
    shown.current = index;
    glide.current?.go(index);
  }, [index]);

  useEffect(() => {
    let left = false;
    void import("./glide").then(({ createGlide }) => {
      if (!left && ref.current) glide.current = createGlide(ref.current, shown.current);
    }, () => {});
    return () => {
      left = true;
      glide.current?.stop();
      glide.current = null;
    };
  }, []);

  return <span ref={ref} className="prep-glide" style={trailPoint(index)} />;
}
