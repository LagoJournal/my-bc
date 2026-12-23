// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PiggyBank} from "../src/PiggyBank.sol";

contract PiggyBankTest is Test {
    PiggyBank bank;
    address alice = makeAddr("alice");

    function setUp() public {
        bank = new PiggyBank();
        vm.deal(alice, 1 ether);
    }

    function test_DepositThenWithdraw_ReturnsFunds() public {
        vm.startPrank(alice);
        bank.deposit{value: 1 ether}();
        assertEq(bank.balances(alice), 1 ether);

        bank.withdraw();
        vm.stopPrank();

        assertEq(bank.balances(alice), 0);
        assertEq(alice.balance, 1 ether);
    }

    // Add your tests here.
}
