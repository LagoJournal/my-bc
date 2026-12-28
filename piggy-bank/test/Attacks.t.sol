// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PiggyBank} from "../src/PiggyBank.sol";

contract BobsContract {
    PiggyBank immutable bank;

    constructor(PiggyBank bank_) {
        bank = bank_;
    }

    function attack() external payable {
        bank.deposit{value: msg.value}();
        bank.withdraw();
    }

    // Runs every time this contract receives ETH.
    receive() external payable {
        if (address(bank).balance >= 1 ether) bank.withdraw();
    }
}

contract AttackTest is Test {
    PiggyBank bank;
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");

    function setUp() public {
        bank = new PiggyBank();
        vm.deal(alice, 5 ether);
        vm.deal(bob, 1 ether);
        vm.prank(alice);
        bank.deposit{value: 5 ether}();
    }

    function test_BobCannotDrainThePot() public {
        BobsContract bobs = new BobsContract(bank);

        vm.prank(bob);
        try bobs.attack{value: 1 ether}() {} catch {}

        assertEq(address(bank).balance, 5 ether, "pot after the attack");
    }

    function test_StrangerCannotBecomeOwner() public {
        address realOwner = bank.owner();

        vm.prank(bob);
        try bank.transferOwnership(bob) {} catch {}

        assertEq(bank.owner(), realOwner, "owner after the attack");
    }
}
