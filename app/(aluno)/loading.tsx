export default function Carregando() {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando">
      <div className="esqueleto" style={{ height: 64, width: "50%", marginBottom: 32 }} />
      <div className="grade-estatisticas">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="esqueleto" style={{ height: 150 }} />
        ))}
      </div>
      <div className="esqueleto" style={{ height: 220 }} />
    </div>
  );
}
