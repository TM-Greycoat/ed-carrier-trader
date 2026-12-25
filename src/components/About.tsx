export function About({ generatedAt }: { generatedAt?: string }) {
  return (
    <div className="card">
      <h2>About</h2>
      <p>Market data is collected from players via EDDN and served by <a href="https://spansh.co.uk">Spansh</a>, refreshed roughly every 15 minutes{generatedAt && ` (last: ${new Date(generatedAt).toLocaleString()})`}.</p>
      <p>Thanks to Spansh, Ardent Insight and the EDDN contributors. Elite Dangerous is © Frontier Developments plc. This is an unofficial fan project.</p>
    </div>
  );
}
