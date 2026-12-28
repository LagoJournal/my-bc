// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract FundMeJar {
    address public owner;
    address public potentialOwner;

    event Tipped(address indexed from, uint256 amount, string message);
    event Withdrawn(address indexed account, uint256 amount);
    event TransferOwnership(address indexed newOwner);

    constructor() {
        owner = msg.sender;
    }

    function tip(string calldata message) external payable {
       require(msg.value > 0, "tip is zero");
       emit Tipped(msg.sender, msg.value, message);
    }

    function withdraw(uint256 amount) external {
      require(msg.sender == owner, "caller is not the owner");
      (bool ok,) = owner.call{value: amount}("");
      require(ok,"withdraw failed");
      emit Withdrawn(owner, amount);
    }


    function transferOwnership(address newOwner) external {
        require( msg.sender == owner, "caller is not the owner");
        potentialOwner = newOwner;
    }

    function acceptOwnership() external {
        require(msg.sender == potentialOwner , "caller is not a potential owner");
        owner = potentialOwner;
        potentialOwner = address(0);
        emit TransferOwnership(owner);
    }
}
