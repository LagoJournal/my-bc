// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {FundMeJar} from "../src/FundMeJar.sol";

/// Owns a jar but refuses every ETH transfer.
contract RefusesEth {
    FundMeJar public jar = new FundMeJar();

    function withdraw(uint256 amount) external {
        jar.withdraw(amount);
    }
}

contract FundMeJarTest is Test {
    FundMeJar jar;
    address me = makeAddr("me");
    address ana = makeAddr("ana");
    address visitor = makeAddr("visitor");
    address stranger = makeAddr("stranger");

    function setUp() public {
        vm.prank(me);
        jar = new FundMeJar();
        vm.deal(visitor, 5 ether);
        vm.prank(visitor);
        jar.tip{value: 2 ether}("great notes");
    }

    function test_AnyoneCanTipWithAMessage() public {
        vm.expectEmit(address(jar));
        emit FundMeJar.Tipped(visitor, 1 ether, "thanks");
        vm.prank(visitor);
        jar.tip{value: 1 ether}("thanks");
        assertEq(address(jar).balance, 3 ether);
    }

    function test_EmptyTipFails() public {
        vm.prank(visitor);
        vm.expectRevert("tip is zero");
        jar.tip("rude message");
    }

    function test_OwnerWithdrawsPart() public {
        vm.prank(me);
        jar.withdraw(0.5 ether);
        assertEq(me.balance, 0.5 ether);
        assertEq(address(jar).balance, 1.5 ether);
    }

    function test_WithdrawAnnouncesIt() public {
        vm.expectEmit(address(jar));
        emit FundMeJar.Withdrawn(me, 1 ether);
        vm.prank(me);
        jar.withdraw(1 ether);
    }

    function test_StrangerCannotWithdraw() public {
        vm.prank(stranger);
        vm.expectRevert("caller is not the owner");
        jar.withdraw(1 ether);
    }

    function test_WithdrawingTooMuchFails() public {
        vm.prank(me);
        vm.expectRevert("withdraw failed");
        jar.withdraw(10 ether);
    }

    function test_FailedTransferIsNotAnnounced() public {
        RefusesEth owner = new RefusesEth();
        FundMeJar other = owner.jar();
        vm.prank(visitor);
        other.tip{value: 1 ether}("hi");
        vm.expectRevert("withdraw failed");
        owner.withdraw(1 ether);
    }

    function test_StrangerCannotStartHandover() public {
        vm.prank(stranger);
        vm.expectRevert("caller is not the owner");
        jar.transferOwnership(stranger);
    }

    function test_StrangerCannotAcceptHandover() public {
        vm.prank(me);
        jar.transferOwnership(ana);
        vm.prank(stranger);
        vm.expectRevert("caller is not a potential owner");
        jar.acceptOwnership();
    }

    function test_MistypedAddressCanBeCorrected() public {
        vm.startPrank(me);
        jar.transferOwnership(address(0xdead));
        assertEq(jar.owner(), me);
        jar.withdraw(1 ether);
        jar.transferOwnership(ana);
        vm.stopPrank();

        vm.prank(ana);
        jar.acceptOwnership();
        assertEq(jar.owner(), ana);
        assertEq(jar.potentialOwner(), address(0));

        vm.prank(me);
        vm.expectRevert("caller is not the owner");
        jar.withdraw(1 ether);
    }
}
