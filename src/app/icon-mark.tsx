/** The home-screen mark: an orange F on black, drawn rather than shipped as a file. */
export function IconMark({ size }: { size: number }) {
  return (
    <div
      style={{
        width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center",
        background: "#000000",
      }}
    >
      <div
        style={{
          width: size * 0.56, height: size * 0.56, borderRadius: size * 0.14, background: "#f26b1d",
          color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: size * 0.36, fontWeight: 700, fontFamily: "sans-serif",
        }}
      >
        F
      </div>
    </div>
  );
}
