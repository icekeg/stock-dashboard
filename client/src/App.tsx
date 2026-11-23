import React, { useState } from 'react';
import HongKongPage from './pages/HongKongPage';
import BitcoinPage from './pages/BitcoinPage';

type Market = 'hkex' | 'bitcoin';

const App: React.FC = () => {
  const [market, setMarket] = useState<Market>('hkex');

  if (market === 'bitcoin') {
    return <BitcoinPage onBack={() => setMarket('hkex')} />;
  }

  return <HongKongPage onOpenBitcoin={() => setMarket('bitcoin')} />;
};

export default App;
