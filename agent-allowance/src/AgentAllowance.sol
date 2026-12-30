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
uint256 public maxIncrease; // in percent, over what a supplier is usually paid

event DebtRegistered(address indexed supplier, uint256 amount, bytes32 invoiceHash, address by);
event DebtPaid(address indexed supplier, uint256 amount, bytes32 invoiceHash, address by);
event PaymentRefused(address indexed supplier, uint256 amount, bytes32 invoiceHash, string reason);
event InvoiceHeld(address indexed supplier, uint256 amount, bytes32 invoiceHash, string reason);

event AgentSet(address agent);
event SupplierSet(address indexed supplier, bool isApproved);
event PayThresholdSet(uint256 amount);
event RegThresholdSet(uint256 amount);
event BudgetSet(uint256 amount);
event MaxIncreaseSet(uint256 percent);
event Withdrawn(uint256 amount);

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
  emit AgentSet(newAgent);
}

function setSupplier(address supplier, bool isApproved) external onlyOwner {
 whitelist[supplier] = isApproved;
 emit SupplierSet(supplier, isApproved);
}

function setPayThreshold(uint256 amount) external onlyOwner {
 thrl_pay = amount;
 emit PayThresholdSet(amount);
}

function setRegThreshold(uint256 amount) external onlyOwner {
 thrl_register = amount;
 emit RegThresholdSet(amount);
}

function setBudget(uint256 amount) external onlyOwner {
 budget = amount;
 emit BudgetSet(amount);
}

function setMaxIncrease(uint256 percent) external onlyOwner {
 maxIncrease = percent;
 emit MaxIncreaseSet(percent);
}

function withdraw(uint256 amount) external onlyOwner {
 require (usdc.balanceOf(address(this)) >= amount, "not enough USDC funds");
 bool ok = usdc.transfer(owner, amount);
 require(ok,"transfer failed");
 emit Withdrawn(amount);
}

// A refused payment returns false instead of reverting, because a revert would erase the event.
function _spend(address to, uint256 amount, bytes32 invoiceHash) internal returns (bool) {
  require(whitelist[to],"not on the whitelist");
  require(usdc.balanceOf(address(this)) >= amount,"not enough USDC funds");
  if(msg.sender == agent){
    uint256 ts_today = block.timestamp / 1 days;
    if(ts_today > ts_lastTx){
      spent = 0;
    }
    ts_lastTx = ts_today;
    
    if(amount + spent > budget){
      emit PaymentRefused(to, amount, invoiceHash, "over budget");
      return false;
    }

    if(amount >= thrl_pay){
      emit PaymentRefused(to, amount, invoiceHash, "over threshold");
      return false;
    }

    spent += amount;
  }
  return true;
}

function registerDebt(address supplier, uint256 amount, bytes32 invoiceHash) external onlyAuth{
  require(whitelist[supplier],"not on the whitelist");
  if((msg.sender == agent)&&(amount >= thrl_register)) {
    revert("over threshold");
  }
  
  apLedger[supplier] += amount;
  
  emit DebtRegistered(supplier, amount, invoiceHash, msg.sender);
}

// The agent leaves an invoice for the owner, who can still register it.
function holdInvoice(address supplier, uint256 amount, bytes32 invoiceHash, string calldata reason) external onlyAuth{
  emit InvoiceHeld(supplier, amount, invoiceHash, reason);
}

function payDebt(address supplier, uint256 amount, bytes32 invoiceHash) external onlyAuth{
  if(!_spend(supplier, amount, invoiceHash)) return;

  apLedger[supplier] -= amount;

  bool ok = usdc.transfer(supplier, amount);
  require (ok, "transfer failed");

  emit DebtPaid(supplier, amount, invoiceHash, msg.sender);
}
}
