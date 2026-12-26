export function About({ generatedAt }: { generatedAt?: string }) {
  return (
    <div className="card">
      <h2>About</h2>
      <p>Market data is collected from players via EDDN and served by <a href="https://spansh.co.uk">Spansh</a>, refreshed roughly every 15 minutes{generatedAt && ` (last: ${new Date(generatedAt).toLocaleString()})`}.</p>
      <p>Thanks to <a href="https://spansh.co.uk">Spansh</a> for the market search API, and to the <a href="https://eddn.edcd.io">EDDN</a> network and the commanders who upload market data to it.</p>
      <p>Source code: <a href="https://github.com/TM-Greycoat/ed-carrier-trader">github.com/TM-Greycoat/ed-carrier-trader</a></p>
      <p>Elite Dangerous is © Frontier Developments plc. This is an unofficial fan project and is not affiliated with Frontier.</p>
    </div>
  );
}
