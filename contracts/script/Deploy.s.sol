// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {LandRegistry} from "../src/LandRegistry.sol";
import {Script, console2} from "forge-std/Script.sol";

/// @notice Deploys LandRegistry, grants operator roles and writes deployments/<chainId>.json.
/// @dev Environment:
///      DEPLOYER_PRIVATE_KEY   key that pays for and signs the deployment (required)
///      REGISTRY_ADMIN         final admin; defaults to the deployer
///      REQUIRED_APPROVALS     registrar approvals per transfer; defaults to 1
///      REGISTRAR_ADDRESSES    comma-separated registry office accounts
///      CONVEYANCER_ADDRESSES  comma-separated legal firm accounts
contract Deploy is Script {
    function run() external returns (LandRegistry registry) {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);
        address admin = vm.envOr("REGISTRY_ADMIN", deployer);
        uint8 required = uint8(vm.envOr("REQUIRED_APPROVALS", uint256(1)));
        address[] memory registrars = vm.envOr("REGISTRAR_ADDRESSES", ",", new address[](0));
        address[] memory conveyancers = vm.envOr("CONVEYANCER_ADDRESSES", ",", new address[](0));

        vm.startBroadcast(deployerKey);
        registry = new LandRegistry(deployer, required);
        bytes32 registrarRole = registry.REGISTRAR_ROLE();
        bytes32 conveyancerRole = registry.CONVEYANCER_ROLE();
        for (uint256 i = 0; i < registrars.length; ++i) {
            registry.grantRole(registrarRole, registrars[i]);
        }
        for (uint256 i = 0; i < conveyancers.length; ++i) {
            registry.grantRole(conveyancerRole, conveyancers[i]);
        }
        if (admin != deployer) {
            registry.grantRole(registry.DEFAULT_ADMIN_ROLE(), admin);
            registry.renounceRole(registry.DEFAULT_ADMIN_ROLE(), deployer);
        }
        vm.stopBroadcast();

        string memory key = "deployment";
        vm.serializeUint(key, "chainId", block.chainid);
        vm.serializeAddress(key, "landRegistry", address(registry));
        vm.serializeAddress(key, "admin", admin);
        vm.serializeUint(key, "requiredApprovals", required);
        vm.serializeAddress(key, "registrars", registrars);
        vm.serializeAddress(key, "conveyancers", conveyancers);
        string memory json = vm.serializeUint(key, "deployedAtBlock", block.number);
        string memory path =
            string.concat(vm.projectRoot(), "/deployments/", vm.toString(block.chainid), ".json");
        vm.writeJson(json, path);

        console2.log("LandRegistry deployed at", address(registry));
        console2.log("Deployment written to", path);
    }
}
