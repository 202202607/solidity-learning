import hre from "hardhat"
import { NativeBank } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { expect } from "chai";
import { DECIMALS } from "./constant";

describe("NativeBank", () => {
    let signers: HardhatEthersSigner[];
    let nativeBankC: NativeBank;

    beforeEach("Deploy NativeBank contract", async () => {
        signers = await hre.ethers.getSigners();
        nativeBankC = await hre.ethers.deployContract("NativeBank");
        await nativeBankC.waitForDeployment();
    });

    it("Should send native token to contract", async () => {
        const staker = signers[0];
        const stakingAmount = hre.ethers.parseEther("1");
        const bankAddr = await nativeBankC.getAddress();

        const tx = {
            to: bankAddr,
            value: stakingAmount,
        };

        const txResp = await staker.sendTransaction(tx);
        await txResp.wait();

        expect(await hre.ethers.provider.getBalance(bankAddr))
            .equal(stakingAmount);

        expect(await nativeBankC.balanceOf(staker.address))
            .equal(stakingAmount);
    });

    it("Should withdraw all the tokens", async () => {
        const staker = signers[0];
        const stakingAmount = hre.ethers.parseEther("10");
        const bankAddr = await nativeBankC.getAddress();

        const tx = {
            to: bankAddr,
            value: stakingAmount,
        };

        const sentTx = await staker.sendTransaction(tx);
        await sentTx.wait();

        expect(await nativeBankC.balanceOf(staker.address))
            .equal(stakingAmount);

        const withdrawTx = await nativeBankC.connect(staker).withdraw();
        await withdrawTx.wait();

        expect(await nativeBankC.balanceOf(staker.address))
            .equal(0n);

        expect(await hre.ethers.provider.getBalance(bankAddr))
            .equal(0n);
    });

    it("Should prevent reentrancy attack", async () => {
        const victim1 = signers[1];
        const victim2 = signers[2];
        const hacker = signers[3];

        const bankAddr = await nativeBankC.getAddress();

        const exploitC = await hre.ethers.deployContract(
            "Exploit",
            [bankAddr],
            hacker
        );
        await exploitC.waitForDeployment();

        const hCAddr = await exploitC.getAddress();
        const stakingAmount = hre.ethers.parseEther("1");

        const v1Tx = {
            to: bankAddr,
            value: stakingAmount,
        };

        const v2Tx = {
            to: bankAddr,
            value: stakingAmount,
        };

        await (await victim1.sendTransaction(v1Tx)).wait();
        await (await victim2.sendTransaction(v2Tx)).wait();

        expect(await hre.ethers.provider.getBalance(bankAddr))
            .equal(stakingAmount * 2n);

        expect(await hre.ethers.provider.getBalance(hCAddr))
            .equal(0n);

        await expect(
            exploitC.exploit({ value: stakingAmount })
        ).to.be.reverted;

        expect(await nativeBankC.balanceOf(victim1.address))
            .equal(stakingAmount);

        expect(await nativeBankC.balanceOf(victim2.address))
            .equal(stakingAmount);

        expect(await hre.ethers.provider.getBalance(bankAddr))
            .equal(stakingAmount * 2n);

        expect(await hre.ethers.provider.getBalance(hCAddr))
            .equal(0n);
    });
});