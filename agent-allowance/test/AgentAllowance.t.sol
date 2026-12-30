// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AgentAllowance} from "../src/AgentAllowance.sol";

/// A pretend USDC, with only what the allowance uses.
contract TestUSDC {
    mapping(address => uint256) public balanceOf;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

contract AgentAllowanceTest is Test {
    uint256 constant USDC = 1e6; // USDC has 6 decimals
    bytes32 constant INVOICE = keccak256("INV-042: 10 laptops, 500 USDC");

    TestUSDC usdc;
    AgentAllowance allowance;
    address owner = makeAddr("owner");
    address agent = makeAddr("agent");
    address supplier = makeAddr("supplier");
    address stranger = makeAddr("stranger");

    /// 1,000 USDC inside. The agent can spend 200 a day, pay less than 101
    /// at a time and register debts of less than 151.
    function setUp() public {
        vm.warp(20_816 days + 9 hours);
        usdc = new TestUSDC();
        vm.startPrank(owner);
        allowance = new AgentAllowance(address(usdc));
        allowance.setAgent(agent);
        allowance.setSupplier(supplier, true);
        allowance.setBudget(200 * USDC);
        allowance.setPayThreshold(101 * USDC);
        allowance.setRegThreshold(151 * USDC);
        vm.stopPrank();
        usdc.mint(address(allowance), 1000 * USDC);
    }

    function register(address who, uint256 amount) internal {
        vm.prank(who);
        allowance.registerDebt(supplier, amount, INVOICE);
    }

    function pay(address who, uint256 amount) internal {
        vm.prank(who);
        allowance.payDebt(supplier, amount, INVOICE);
    }

    /// The agent tries to pay: the contract says why not, and nothing moves.
    function refused(uint256 amount, string memory reason) internal {
        uint256 paid = usdc.balanceOf(supplier);
        uint256 owed = allowance.apLedger(supplier);
        uint256 spent = allowance.spent();
        vm.expectEmit(address(allowance));
        emit AgentAllowance.PaymentRefused(supplier, amount, INVOICE, reason);
        pay(agent, amount);
        assertEq(usdc.balanceOf(supplier), paid);
        assertEq(allowance.apLedger(supplier), owed);
        assertEq(allowance.spent(), spent);
    }

    // Attacks

    function test_HackedSupplierGetsAtMostOneDayOfBudget() public {
        for (uint256 i; i < 10; i++) {
            register(agent, 100 * USDC);
            pay(agent, 100 * USDC);
        }
        assertEq(usdc.balanceOf(supplier), 200 * USDC);
    }

    function test_RemovedSupplierIsNotPaid() public {
        register(owner, 100 * USDC);
        vm.prank(owner);
        allowance.setSupplier(supplier, false);
        vm.expectRevert("not on the whitelist");
        pay(agent, 100 * USDC);
        vm.expectRevert("not on the whitelist");
        pay(owner, 100 * USDC);
    }

    function test_StoppedAgentCannotPay() public {
        register(owner, 50 * USDC);
        vm.prank(owner);
        allowance.setAgent(address(0));
        vm.expectRevert("auth failed");
        pay(agent, 50 * USDC);
    }

    function test_AgentCannotUseTheOwnerFunctions() public {
        assertOnlyOwner(agent);
    }

    function test_StrangersCannotDoAnything() public {
        assertOnlyOwner(stranger);
        vm.expectRevert("auth failed");
        register(stranger, 1);
        vm.expectRevert("auth failed");
        pay(stranger, 1);
    }

    function assertOnlyOwner(address who) internal {
        vm.startPrank(who);
        vm.expectRevert("auth failed");
        allowance.setAgent(who);
        vm.expectRevert("auth failed");
        allowance.setSupplier(who, true);
        vm.expectRevert("auth failed");
        allowance.setBudget(1);
        vm.expectRevert("auth failed");
        allowance.setPayThreshold(1);
        vm.expectRevert("auth failed");
        allowance.setRegThreshold(1);
        vm.expectRevert("auth failed");
        allowance.withdraw(1);
        vm.stopPrank();
    }

    // Registering

    function test_RegisteringSavesTheDebtAndTheInvoice() public {
        vm.expectEmit(address(allowance));
        emit AgentAllowance.DebtRegistered(supplier, 100 * USDC, INVOICE, agent);
        register(agent, 100 * USDC);
        register(agent, 50 * USDC);
        assertEq(allowance.apLedger(supplier), 150 * USDC);
    }

    function test_BigDebtsNeedTheOwner() public {
        vm.expectRevert("over threshold");
        register(agent, 151 * USDC);
        register(owner, 500 * USDC);
        assertEq(allowance.apLedger(supplier), 500 * USDC);
    }

    function test_UnknownSupplierCannotBeRegistered() public {
        vm.prank(agent);
        vm.expectRevert("not on the whitelist");
        allowance.registerDebt(stranger, 1, INVOICE);
    }

    // Paying

    function test_PayingMovesTheMoneyAndLowersTheDebt() public {
        register(agent, 100 * USDC);
        vm.expectEmit(address(allowance));
        emit AgentAllowance.DebtPaid(supplier, 60 * USDC, INVOICE, agent);
        pay(agent, 60 * USDC);
        assertEq(usdc.balanceOf(supplier), 60 * USDC);
        assertEq(allowance.apLedger(supplier), 40 * USDC);
    }

    function test_CannotPayMoreThanOwed() public {
        register(owner, 50 * USDC);
        vm.expectRevert();
        pay(owner, 51 * USDC);
    }

    function test_AgentCannotPayTooMuchAtOnce() public {
        register(owner, 150 * USDC);
        refused(101 * USDC, "over threshold");
    }

    function test_BudgetComesBackTheNextDay() public {
        register(owner, 400 * USDC);
        pay(agent, 100 * USDC);
        pay(agent, 100 * USDC);
        refused(1, "over budget");
        vm.warp(20_817 days);
        pay(agent, 100 * USDC);
        assertEq(allowance.spent(), 100 * USDC);
    }

    function test_OwnerPaysTheLaptopsWithoutUsingTheBudget() public {
        register(owner, 500 * USDC);
        vm.expectEmit(address(allowance));
        emit AgentAllowance.DebtPaid(supplier, 500 * USDC, INVOICE, owner);
        pay(owner, 500 * USDC);
        assertEq(usdc.balanceOf(supplier), 500 * USDC);
        assertEq(allowance.spent(), 0);
    }

    function test_CannotPayWithoutFunds() public {
        register(owner, 2000 * USDC);
        vm.expectRevert("not enough USDC funds");
        pay(owner, 2000 * USDC);
    }

    // Owner

    function test_EveryChangeOfTheRulesLeavesAnEvent() public {
        vm.startPrank(owner);
        vm.expectEmit(address(allowance));
        emit AgentAllowance.AgentSet(stranger);
        allowance.setAgent(stranger);
        vm.expectEmit(address(allowance));
        emit AgentAllowance.SupplierSet(supplier, false);
        allowance.setSupplier(supplier, false);
        vm.expectEmit(address(allowance));
        emit AgentAllowance.PayThresholdSet(1);
        allowance.setPayThreshold(1);
        vm.expectEmit(address(allowance));
        emit AgentAllowance.RegThresholdSet(2);
        allowance.setRegThreshold(2);
        vm.expectEmit(address(allowance));
        emit AgentAllowance.BudgetSet(3);
        allowance.setBudget(3);
        vm.expectEmit(address(allowance));
        emit AgentAllowance.Withdrawn(4);
        allowance.withdraw(4);
        vm.stopPrank();
    }

    function test_HeldInvoiceWaitsForTheOwner() public {
        vm.expectEmit(address(allowance));
        emit AgentAllowance.InvoiceHeld(supplier, 120 * USDC, INVOICE, "too high");
        vm.prank(agent);
        allowance.holdInvoice(supplier, 120 * USDC, INVOICE, "too high");
        assertEq(allowance.apLedger(supplier), 0);

        register(owner, 120 * USDC);
        assertEq(allowance.apLedger(supplier), 120 * USDC);

        vm.prank(stranger);
        vm.expectRevert("auth failed");
        allowance.holdInvoice(supplier, 1, INVOICE, "");
    }

    function test_OnlyTheOwnerChangesTheMaxIncrease() public {
        vm.prank(agent);
        vm.expectRevert("auth failed");
        allowance.setMaxIncrease(500);

        vm.expectEmit(address(allowance));
        emit AgentAllowance.MaxIncreaseSet(30);
        vm.prank(owner);
        allowance.setMaxIncrease(30);
        assertEq(allowance.maxIncrease(), 30);
    }

    function test_OwnerWithdrawsAnyAmount() public {
        vm.prank(owner);
        allowance.withdraw(300 * USDC);
        assertEq(usdc.balanceOf(owner), 300 * USDC);
    }

    function test_NewAgentIsLockedUntilTheLimitsAreSet() public {
        vm.startPrank(owner);
        AgentAllowance fresh = new AgentAllowance(address(usdc));
        fresh.setAgent(agent);
        fresh.setSupplier(supplier, true);
        vm.stopPrank();
        vm.prank(agent);
        vm.expectRevert("over threshold");
        fresh.registerDebt(supplier, 1, INVOICE);
    }
}
