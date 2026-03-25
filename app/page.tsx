"use client";

declare global {
  interface Window {
    ethereum?: any;
  }
}

import { useState, useRef } from "react";
import { ethers } from "ethers";

const CONTRACT_ADDRESS = "0xCe692FA24bCd93c3ED8340c73d4660aFba62d3AB";
const ABI = [
  "function bet(uint chance) payable",
  "event Bet(address player,uint amount,uint chance,uint roll,bool win,uint payout)"
];

export default function Home() {
  const [amount, setAmount] = useState(1);
  const [chance, setChance] = useState(50);
  const [status, setStatus] = useState("");
  const [account, setAccount] = useState("");
  const [rollResult, setRollResult] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);

  const rollRef = useRef<any>(null);

  const houseEdge = 2;
  const payoutCalc = ((100 - houseEdge) / chance).toFixed(2);

  const getChanceColor = () => {
    if (chance > 70) return "text-blue-400";
    if (chance < 30) return "text-red-400";
    return "text-white";
  };

  // 🔊 SOUND LOKAL (AMAN)
  const playTick = () => {
    const audio = new Audio("/tick.mp3");
    audio.volume = 0.2;
    audio.play().catch(() => {});
  };

  // 🔥 SWITCH NETWORK
  const switchToPaxeer = async () => {
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0x7D" }],
      });
    } catch (err: any) {
      if (err.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: "0x7D",
              chainName: "Paxeer Network",
              nativeCurrency: {
                name: "PAX",
                symbol: "PAX",
                decimals: 18,
              },
              rpcUrls: ["https://public-rpc.paxeer.app/rpc"],
              blockExplorerUrls: ["https://paxscan.io"],
            },
          ],
        });
      }
    }
  };

  // 🔌 CONNECT
  const connectWallet = async () => {
    if (!window.ethereum) return alert("Install wallet dulu");

    await switchToPaxeer();

    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts",
    });

    setAccount(accounts[0]);
  };

  // 🎲 ANIMASI
  const startRolling = () => {
    setRolling(true);

    rollRef.current = setInterval(() => {
      const rand = Math.floor(Math.random() * 100);
      setRollResult(rand);
      playTick();
    }, 60);
  };

  const stopRolling = (finalRoll: number) => {
    clearInterval(rollRef.current);
    setRollResult(finalRoll);
    setRolling(false);
  };

  // 🎲 PLAY
  const play = async () => {
    try {
      if (!window.ethereum) return alert("Install wallet dulu");

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);

      setStatus("⏳ Rolling...");
      startRolling();

      const tx = await contract.bet(chance, {
        value: ethers.parseEther(amount.toString()),
      });

      const receipt = await tx.wait();
      const iface = new ethers.Interface(ABI);

      for (let log of receipt.logs) {
        try {
          const parsed = iface.parseLog(log);

          if (parsed.name === "Bet") {
            const win = parsed.args.win;
            const payout = ethers.formatEther(parsed.args.payout);
            const roll = Number(parsed.args.roll);

            stopRolling(roll);

            if (win) {
              setStatus(`🟢 WIN +${payout} PAX`);
            } else {
              setStatus(`🔴 LOSE -${amount} PAX`);
            }
          }
        } catch {}
      }

    } catch (err) {
      console.log(err);
      setStatus("❌ Error");
      setRolling(false);
    }
  };

  return (
    <main className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-6 px-4">

      {/* CONNECT */}
      <button
        onClick={connectWallet}
        className="absolute top-4 right-4 bg-white text-black px-4 py-2 rounded"
      >
        {account ? account.slice(0, 6) + "..." : "Connect"}
      </button>

      <h1 className="text-4xl font-bold">🎲 PaxPlay</h1>

      {/* AMOUNT */}
      <div className="w-full max-w-xs">
        <p className="text-gray-400 text-center">Bet Amount (PAX)</p>
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="bg-gray-900 p-3 rounded w-full text-center"
        />
      </div>

      {/* CHANCE */}
      <div className="w-full max-w-xs">
        <p className={`text-center ${getChanceColor()}`}>
          Chance: {chance}%
        </p>

        <input
          type="range"
          min="5"
          max="95"
          value={chance}
          onChange={(e) => setChance(Number(e.target.value))}
          className="w-full"
        />
      </div>

      {/* BAR */}
      <div className="w-full max-w-xs">
        <div className="relative h-6 bg-gray-800 rounded">

          <div
            className="absolute h-6 bg-blue-500 rounded"
            style={{ width: `${chance}%` }}
          />

          {rollResult !== null && (
            <div
              className="absolute flex flex-col items-center"
              style={{ left: `${rollResult}%` }}
            >
              <div className="text-xs">{rollResult}</div>
              <div>▼</div>
            </div>
          )}
        </div>
      </div>

      {/* PAYOUT */}
      <div className="text-xl">Win x{payoutCalc}</div>

      {/* BUTTON */}
      <button
        onClick={play}
        disabled={rolling}
        className="bg-white text-black px-8 py-3 rounded-xl font-bold"
      >
        {rolling ? "ROLLING..." : "ROLL 🎲"}
      </button>

      {/* STATUS */}
      <p
        className={`font-bold ${
          status.includes("WIN")
            ? "text-green-400"
            : status.includes("LOSE")
            ? "text-red-400"
            : "text-gray-400"
        }`}
      >
        {status}
      </p>

    </main>
  );
}
