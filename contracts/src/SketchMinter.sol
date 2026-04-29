// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";

contract SketchMinter is ERC721URIStorage, Ownable {
    uint256 private _nextTokenId = 1;

    event SketchMinted(address indexed minter, uint256 indexed tokenId, string tokenUri);

    constructor(address initialOwner) ERC721("DecentDraw Sketch", "DDSK") Ownable(initialOwner) {}

    function mint(string memory tokenUri) external returns (uint256 tokenId) {
        tokenId = _mintInternal(msg.sender, tokenUri);
    }

    function mintTo(address to, string memory tokenUri) external onlyOwner returns (uint256 tokenId) {
        tokenId = _mintInternal(to, tokenUri);
    }

    function _mintInternal(address to, string memory tokenUri) internal returns (uint256 tokenId) {
        tokenId = _nextTokenId++;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, tokenUri);
        emit SketchMinted(to, tokenId, tokenUri);
    }
}
