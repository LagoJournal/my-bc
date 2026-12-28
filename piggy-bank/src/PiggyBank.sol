// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Practice contract with bugs planted on purpose. Never deploy it with real money. 
contract PiggyBank {
    address public owner;
    bool public paused;
    mapping(address => uint256) public balances;

    event Deposited(address indexed account, uint256 amount);
    event Withdrawn(address indexed account, uint256 amount);

    constructor() {
        owner = msg.sender;
    }

    function deposit() external payable {
        require(!paused, "paused");
        balances[msg.sender] += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    function withdraw() external {
        require(!paused, "paused");
        uint256 amount = balances[msg.sender];
        require(amount > 0, "nothing to withdraw");
        
        // balance withdraw effect
        balances[msg.sender] = 0;
        
        (bool ok,) = msg.sender.call{value: amount}("");
        require(ok, "transfer failed");

        emit Withdrawn(msg.sender, amount);
    }

    function setPaused(bool value) external {
        // auth gate
        require(msg.sender == owner, "not owner");
        
        paused = value;
    }

    function transferOwnership(address newOwner) external {
        require(owner == msg.sender, "sender is not the owner") ?
        owner = newOwner;
    }
}
