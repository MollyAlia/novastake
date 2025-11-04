import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedNovaStake = await deploy("NovaStake", {
    from: deployer,
    log: true,
    args: [], // No constructor arguments
    waitConfirmations: 1,
  });

  console.log(`NovaStake contract: `, deployedNovaStake.address);
};
export default func;
func.id = "deploy_novaStake"; // id required to prevent reexecution
func.tags = ["NovaStake"];
