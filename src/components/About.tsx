export function About({ generatedAt }: { generatedAt?: string }) {
  return (
    <div className="card">
      <h2>About</h2>
      <p>Market data is collected from players via EDDN and served by <a href="https://spansh.co.uk">Spansh</a>, refreshed roughly every 15 minutes{generatedAt && ` (last: ${new Date(generatedAt).toLocaleString()})`}.</p>
      <p>Thanks to <a href="https://spansh.co.uk">Spansh</a> for the market search API, and to the <a href="https://eddn.edcd.io">EDDN</a> network and the commanders who upload market data to it.</p>
      <p>Station type icons are fan-made by CMDR SpyTec, from <a href="https://github.com/Venefilyn/EDAssets">EDAssets</a> (MIT licence, © 2015 Eric "SpyTec" Gustavsson).</p>
      <p>Commodity category icons are from <a href="https://lucide.dev">Lucide</a> (ISC licence), <a href="https://tabler.io/icons">Tabler Icons</a> (MIT) and <a href="https://phosphoricons.com">Phosphor Icons</a> (MIT).</p>
      <h3>Privacy</h3>
      <p>Your trades, watches and settings stay on this device. If you enter a carrier ID in Settings, only that ID is sent to this project's server so its market can be tracked; IDs not seen for 14 days are deleted. Carrier markets come from public EDDN/Spansh data. No account, IP address, device or other personal information is collected or stored.</p>
      <p>Source code: <a href="https://github.com/TM-Greycoat/ed-carrier-trader">github.com/TM-Greycoat/ed-carrier-trader</a></p>
      <p>Elite Dangerous is © Frontier Developments plc. This is an unofficial fan project and is not affiliated with Frontier.</p>
    </div>
  );
}
