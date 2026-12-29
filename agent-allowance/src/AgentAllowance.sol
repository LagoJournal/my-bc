// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

contract AgentAllowance { 
IERC20 public usdc;

address public owner;
address public agent;

mapping(address => bool) public whitelist;
mapping(address => uint256) public apLedger;

uint256 public budget;
uint256 public spent;
uint256 public ts_lastTx;
uint256 public thrl_pay;
uint256 public thrl_register;

event DebtRegistered(address indexed supplier, uint256 amount, bytes32 invoiceHash, address by);
event DebtPaid(address indexed supplier, uint256 amount);

modifier onlyOwner{
  require(msg.sender == owner,"auth failed");
  _;
}

modifier onlyAuth{
  require(msg.sender == owner || msg.sender == agent,"auth failed"); 
  _;
}

constructor(address usdcAddress) {
    owner = msg.sender;
    usdc = IERC20(usdcAddress);
}

function setAgent(address newAgent) external onlyOwner {
  agent = newAgent;
}

function setSupplier(address supplier, bool isApproved) external onlyOwner {
 whitelist[supplier] = isApproved;
}

function setPayThreshold(uint256 amount) external onlyOwner {
 thrl_pay = amount;
}

function setRegThreshold(uint256 amount) external onlyOwner {
 thrl_register = amount;
}

function setBudget(uint256 amount) external onlyOwner {
 budget = amount;
}

function withdraw(uint256 amount) external onlyOwner {
 require (usdc.balanceOf(address(this)) >= amount, "not enough USDC funds");
 bool ok = usdc.transfer(owner, amount);
 require(ok,"transfer failed");
}

function _spend(address to, uint256 amount) internal {
  require(whitelist[to],"not on the whitelist");
  require(usdc.balanceOf(address(this)) >= amount,"not enough USDC funds");
  if(msg.sender == agent){
    uint256 ts_today = block.timestamp / 1 days;
    if(ts_today > ts_lastTx){
      spent = 0;
    }
    ts_lastTx = ts_today;
    
    require((amount + spent) <= budget,"over budget");
    require(amount < thrl_pay, "over threshold");

    spent += amount;
  }
}

function registerDebt(address supplier, uint256 amount, bytes32 invoiceHash) external onlyAuth{
  require(whitelist[supplier],"not on the whitelist");
  if((msg.sender == agent)&&(amount >= thrl_register)) {
    revert("over threshold");
  }
  
  apLedger[supplier] += amount;
  
  emit DebtRegistered(supplier, amount, invoiceHash, msg.sender);
}

function payDebt(address supplier, uint256 amount) external onlyAuth{
  _spend(supplier, amount);
  apLedger[supplier] -= amount;

  bool ok = usdc.transfer(supplier, amount);
  require (ok, "transfer failed");

  emit DebtPaid(supplier, amount);

}
}
