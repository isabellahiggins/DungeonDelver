import * as Phaser from "phaser";
import{ MAP_KEY, MAP_FILE, GROUND_TILESET_NAME,
     GROUND_KEY, GROUND_FILE,DECO_TILESET_NAME,
     DECO_KEY,DECO_FILE,GROUND_LAYER,DECO_LAYER,
	ENEMY_KEY, ENEMY_FILE, PLAYER_KEY, PLAYER_FILE, BULLET_FILE, BULLET_KEY,
	MUSIC_KEY,MUSIC_FILE,GAMEOVER_MUSIC_KEY, GAMEOVER_MUSIC_FILE, PLAYER_HURT_KEY, PLAYER_HURT_FILE, PLAYER_SHOOT_KEY, PLAYER_SHOOT_FILE, WIN_MUSIC_KEY, WIN_MUSIC_FILE, 
     VISION_BLINDNESS_KEY,
     VISION_BLINDNESS_FILE,
     POWERUPSSPRITES_FILE,
     POWERUPSSPRITES_KEY,
	 BARRIER_SPRITE_FILE,
	 BARRIER_SPRITE_KEY, ENEMY_HURT_FILE, ENEMY_HURT_KEY, POWERUP_SFX, POWERUP_SFX_FILE,
	 LIFEUP_SFX,
	 LIFEUP_SFX_FILE,
	 BARRIER_SOUND_FILE,
	 BARRIER_SOUND_KEY, HEALTH_FILL_KEY, HEALTH_FILL_FILE, HEALTH_PANEL_FILE, HEALTH_PANEL_KEY,
     SCORE_PANEL_FILE, SCORE_PANEL_KEY, WAVE_PANEL_FILE, WAVE_PANEL_KEY,
	 BOOM_SOUND_KEY,
	 BOOM_SOUND_FILE,
   NEGATIVE_POWERUP_SFX_KEY, NEGATIVE_POWERUP_SFX_FILE,
   BOOM_SPRITE_KEY,
   BOOM_SPTITE_FILE} from "../assets.ts";
import PowerUp from "../entities/PowerUp.ts";
import  type {PowerUpType} from "../PowerUpType.ts";
import {EnemySpawner} from "../EnemySpawner.ts";
import Player from "../entities/Player.ts";
import { SpawnPosition } from "../SpawnPosition.ts";
import Bullet from "../entities/bullet.ts";
import { Enemy } from "../entities/Enemy.ts";
import EasyStar from 'easystarjs';
import {Barrier} from "../entities/Barrier.ts";

export default class LevelScene extends Phaser.Scene {
     private map!: Phaser.Tilemaps.Tilemap;
     private ground!: Phaser.Tilemaps.TilemapLayer;
     private deco!: Phaser.Tilemaps.TilemapLayer;
	private enemySpawner! : EnemySpawner;
     private player! : Player;
	private spawnTime: integer = 0;

     // waves
	private timeBetweenWaves: integer = 3000; // In Milliseconds
     private waveTimer?: Phaser.Time.TimerEvent;
     private forceNextWaveTime = 20000; // Start the next wave after 20 seconds.
     private nextWaveScheduled = false;
     private currentWave = 1;
     private totalWaves = 3;
     private enemiesThisWave = 12;
     private waveInProgress = false;
     private lives = 3;
     private scoreText!: Phaser.GameObjects.Text;
     private waveText!: Phaser.GameObjects.Text;
     private enemiesText!: Phaser.GameObjects.Text;
     private healthFill!: Phaser.GameObjects.Image;

     // score system
     private score = 0;
     private pointsPerKill = 100;
     private pointsThreshold = 5000;

     //powerups
     private powerUpTypes: PowerUpType[] = ["spread", "life", "rapidShot", "speed", "knockback", "aoeBomb", "addEnemies", "visionBlindness", "speedDown", "slowFirerate", "barrier"];

	 // Pathfinding
	 private easystar!: EasyStar.js;
	 private grid: number[][] = [];

     
     constructor(){
          super("LevelScene");
     }

     init(): void{
          this.lives = 3;
          this.score = 0;
          this.pointsPerKill = 100;
          this.pointsThreshold = 5000;
          this.spawnTime = 0;
          this.currentWave = 1;
          this.enemiesThisWave = 12;
          this.waveInProgress = false;
          this.nextWaveScheduled = false;
     }

     preload(): void{
          this.load.tilemapTiledJSON(MAP_KEY, MAP_FILE);
          this.load.image(GROUND_KEY, GROUND_FILE);
          this.load.image(DECO_KEY, DECO_FILE);
		this.load.spritesheet(ENEMY_KEY, ENEMY_FILE, { frameWidth: 18, frameHeight: 18 });
          this.load.spritesheet(POWERUPSSPRITES_KEY, POWERUPSSPRITES_FILE, {frameWidth: 18, frameHeight: 18});
		this.load.image(PLAYER_KEY, PLAYER_FILE);
		this.load.image(BULLET_KEY, BULLET_FILE);
          this.load.image(HEALTH_FILL_KEY, HEALTH_FILL_FILE);
          this.load.image(HEALTH_PANEL_KEY, HEALTH_PANEL_FILE);
          this.load.image(SCORE_PANEL_KEY, SCORE_PANEL_FILE);
          this.load.image(WAVE_PANEL_KEY, WAVE_PANEL_FILE);
		this.load.audio(MUSIC_KEY, MUSIC_FILE);
		this.load.audio(GAMEOVER_MUSIC_KEY, GAMEOVER_MUSIC_FILE);
		this.load.audio(PLAYER_HURT_KEY, PLAYER_HURT_FILE);
		this.load.audio(LIFEUP_SFX, LIFEUP_SFX_FILE);
          this.load.audio(PLAYER_SHOOT_KEY, PLAYER_SHOOT_FILE);
          this.load.audio(WIN_MUSIC_KEY, WIN_MUSIC_FILE);
          this.load.audio(ENEMY_HURT_KEY, ENEMY_HURT_FILE);
          this.load.audio(POWERUP_SFX, POWERUP_SFX_FILE);
		this.load.image(BARRIER_SPRITE_KEY, BARRIER_SPRITE_FILE);
		this.load.image(VISION_BLINDNESS_KEY, VISION_BLINDNESS_FILE);
		this.load.audio(BARRIER_SOUND_KEY, BARRIER_SOUND_FILE);
		this.load.audio(BOOM_SOUND_KEY, BOOM_SOUND_FILE);
		this.load.spritesheet(BOOM_SPRITE_KEY, BOOM_SPTITE_FILE, { frameWidth: 200, frameHeight: 282 });
          this.load.audio(NEGATIVE_POWERUP_SFX_KEY, NEGATIVE_POWERUP_SFX_FILE);
     }

     private createMap(): void{
          this.map = this.make.tilemap({key: MAP_KEY});
          const groundTiles = this.map.addTilesetImage(GROUND_TILESET_NAME, GROUND_KEY);
          if (groundTiles == null){
               throw new Error(`No Tileset "${GROUND_TILESET_NAME}" found in map`);
          }
          const decoTiles = this.map.addTilesetImage(DECO_TILESET_NAME, DECO_KEY);
          if (decoTiles == null){
               throw new Error(`No Tileset "${DECO_TILESET_NAME}" found in map`);
          }

          this.ground = this.map.createLayer(GROUND_LAYER, [groundTiles, decoTiles]) as Phaser.Tilemaps.TilemapLayer;
          this.deco = this.map.createLayer(DECO_LAYER, [groundTiles, decoTiles]) as Phaser.Tilemaps.TilemapLayer;  
          this.ground.setCollisionByProperty({ collision: true });
          this.deco.setCollisionByProperty({ collision: true });
     }

	 private createSpawner(){
		const width = this.sys.game.canvas.width;
		const height = this.sys.game.canvas.height;

		const spawn1 : SpawnPosition = new SpawnPosition((width -32) / 2, 0);
		const spawn2 : SpawnPosition = new SpawnPosition((width -32), (height -32) / 2);
		const spawn3 : SpawnPosition = new SpawnPosition((width -32) / 2, (height -32));
		const spawn4 : SpawnPosition = new SpawnPosition(0, (height -32) / 2);

		this.enemySpawner = new EnemySpawner(this, this.easystar, spawn1, spawn2, spawn3, spawn4);
	 }

      private createPlayer(): void{
          const centreX = this.sys.game.canvas.width / 2;
          const centreY = this.sys.game.canvas.height / 2;
          this.player = new Player(this, centreX, centreY);
          this.player.setScale(4);
      }

      private updatehud(): void{
          this.scoreText.setText(`${this.score}`);
          this.waveText.setText(`${this.currentWave}/${this.totalWaves}`);
          this.enemiesText.setText(`${this.enemySpawner.enemiesLeft()}`);


          //health bar
          this.healthFill.setCrop(0,0, this.healthFill.width * Math.min(this.lives / 3, 1), this.healthFill.height);
      }

      private loseLife(): void{
          if(this.player.isGodMode()){
               return;
          }
          
          this.lives = this.lives - 1;
          this.updatehud();
          this.player.makeGodMode();
          this.sound.play(PLAYER_HURT_KEY);
          this.pointsPerKill = 100;
          if(this.lives <=0){
			this.sound.stopAll();
			this.sound.play(PLAYER_HURT_KEY);
               this.scene.start("GameOver");
          }
      }

	  private createEasystar(){
		this.easystar = new EasyStar.js();
		
		this.easystar.enableDiagonals();
		this.easystar.disableCornerCutting();

		this.grid = [];

		for (let y = 0; y < this.map.height; y++) {
			const row: number[] = [];

			for (let x = 0; x < this.map.width; x++) {
				
				const tile = this.deco.getTileAt(x, y);

				if(tile){
					row.push(0);
				}
				else{
					row.push(1);
				}
			}

			this.grid.push(row);
		}

		console.log("Start Of World Print")
		for (const row of this.grid) {
			console.log(row.join(" "));
		}
		console.log("End Of World Print")

		this.easystar.setGrid(this.grid);

		const acceptableTiles: number[] = [1, 2];

		this.easystar.setTileCost(2, 10000);

		this.easystar.setAcceptableTiles(acceptableTiles);
	  }

	killEnemy(enemy: Enemy, bullet: Bullet): void{

          const force = bullet.getKnockbackForce();

          if (force > 0) {
               const knockback = this.physics.velocityFromRotation(
                    bullet.rotation,
                    force
               );

               enemy.applyKnockback(knockback.x, knockback.y);
          }

          bullet.destroy();

          if (!enemy.shotTook()) {
               return;
          }

          // increase score
          this.score += this.pointsPerKill;
          this.pointsPerKill += 50; // increase points per kill for next enemy, to be reset when damage is taken or wave is completed

           //Chance to spawn powerup and drop on enemy body
          const dropChance = Phaser.Math.RND.between(1, 30);
          if (dropChance <= 15){
               const powerUpType = Phaser.Math.RND.pick(this.powerUpTypes);
               const pickup = new PowerUp(this, enemy.x, enemy.y, powerUpType);

               this.physics.add.overlap(this.player, pickup, () =>{
                    const negativeTypes: PowerUpType[] = ["addEnemies", "visionBlindness", "speedDown", "slowFirerate"];
                    if(!negativeTypes.includes(powerUpType)){
                         this.sound.play(POWERUP_SFX);
                    }
                    if(powerUpType === "life"){
                         this.lives++;
                         this.updatehud();
                    }else if (powerUpType === "spread"){
                         this.player.activateSpreadShot();

                         const pickupMsg = this.add.text(
                              this.sys.game.canvas.width / 2, 
                              this.sys.game.canvas.height / 2,
                              "BULLET SPREAD", 
                              {fontSize: "65px", color: "#ffffff", stroke: '#000000', strokeThickness: 7}
                         ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
                         this.time.delayedCall(1500, () => pickupMsg.destroy());

                    }else if(powerUpType === "rapidShot"){
                         this.player.activateRapidShot();

                         const pickupMsg = this.add.text(
                              this.sys.game.canvas.width / 2, 
                              this.sys.game.canvas.height / 2,
                              "RAPID SHOT", 
                              {fontSize: "65px", color: "#ffffff", stroke: '#000000', strokeThickness: 7}
                         ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
                         this.time.delayedCall(1500, () => pickupMsg.destroy());

                    }else if(powerUpType === "speed"){
                         this.player.activateSpeed();
                         const pickupMsg = this.add.text(
                              this.sys.game.canvas.width / 2, 
                              this.sys.game.canvas.height / 2,
                              "SPEED UP", 
                              {fontSize: "65px", color: "#ffffff", stroke: '#000000', strokeThickness: 7}
                         ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
                         this.time.delayedCall(1500, () => pickupMsg.destroy());

                    } else if(powerUpType === "knockback"){
                         this.player.activateKnockback();
                         const pickupMsg = this.add.text(
                              this.sys.game.canvas.width / 2, 
                              this.sys.game.canvas.height / 2,
                              "KNOCKBACK", 
                              {fontSize: "65px", color: "#ffffff", stroke: '#000000', strokeThickness: 7}
                         ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
                         this.time.delayedCall(1500, () => pickupMsg.destroy());

                    } else if(powerUpType === "aoeBomb"){
                         this.activateAoeBomb();
						 const sprite = this.physics.add.sprite(this.player.x, this.player.y, BOOM_SPRITE_KEY);

						 sprite.once('animationcomplete', () => {
							sprite.destroy();
						});

						 sprite.play("PlayBoom")
                         const pickupMsg = this.add.text(
                              this.sys.game.canvas.width / 2, 
                              this.sys.game.canvas.height / 2,
                              "+1 BOMB", 
                              {fontSize: "65px", color: "#ffffff", stroke: '#000000', strokeThickness: 7}
                         ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
                         this.time.delayedCall(1500, () => pickupMsg.destroy());
                    }else if(powerUpType === "slowFirerate"){
                         this.player.activateSlowFireRate();
                         const pickupMsg = this.add.text(
                              this.sys.game.canvas.width / 2, 
                              this.sys.game.canvas.height / 2,
                              "SLOW FIRERATE", 
                              {fontSize: "65px", color: "#ffffff", stroke: '#000000', strokeThickness: 7}
                         ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
                         this.time.delayedCall(1500, () => pickupMsg.destroy());

                    }else if(powerUpType === "addEnemies"){
                         this.enemySpawner.addEnemies(8);
                         this.updatehud();
                         this.sound.play(NEGATIVE_POWERUP_SFX_KEY, {volume: 0.5});
                         const pickupMsg = this.add.text(
                              this.sys.game.canvas.width / 2, 
                              this.sys.game.canvas.height / 2,
                              "MORE ENEMIES!", 
                              {fontSize: "65px", color: "#ffffff", stroke: '#000000', strokeThickness: 7}
                         ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
                         this.time.delayedCall(1500, () => pickupMsg.destroy());

                    }else if(powerUpType === "visionBlindness"){
                         this.player.activateBlind();
                         this.sound.play(NEGATIVE_POWERUP_SFX_KEY, {volume: 0.5});
                         const pickupMsg = this.add.text(
                              this.sys.game.canvas.width / 2, 
                              this.sys.game.canvas.height / 2,
                              "VISION BLINDED", 
                              {fontSize: "65px", color: "#ffffff", stroke: '#000000', strokeThickness: 7}
                         ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
                         this.time.delayedCall(1500, () => pickupMsg.destroy());

                    }else if(powerUpType === "speedDown"){
                         this.player.activateSpeedDown();
                         this.sound.play(NEGATIVE_POWERUP_SFX_KEY, {volume: 0.5});
                         const pickupMsg = this.add.text(
                              this.sys.game.canvas.width / 2, 
                              this.sys.game.canvas.height / 2,
                              "SPEED DOWN", 
                              {fontSize: "65px", color: "#ffffff", stroke: '#000000', strokeThickness: 7}
                         ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
                         this.time.delayedCall(1500, () => pickupMsg.destroy());

                    }else if(powerUpType === "barrier"){
                         this.player.addBarriers(4);
						 this.updatehud();
                               const pickupMsg = this.add.text(
                              this.sys.game.canvas.width / 2, 
                              this.sys.game.canvas.height / 2,
                              "+4 BARRIERS", 
                              {fontSize: "65px", color: "#ffffff", stroke: '#000000', strokeThickness: 7}
                         ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
                         this.time.delayedCall(1500, () => pickupMsg.destroy());
                    }

                    pickup.destroy();
               });
          }

		this.enemySpawner.removeEnemy(enemy);
		this.updatehud();
		enemy.destroy();
	  }

	registerNewEnemies(){
		this.physics.add.overlap(this.enemySpawner.getEnemies(), this.player.getAllBullets(), (e, f)=>{
			this.killEnemy(e as Enemy, f as Bullet);
		})
		this.physics.add.overlap(this.player, this.enemySpawner.getEnemies(), ()=>{
			this.loseLife();
		})
		this.physics.add.collider(this.enemySpawner.getEnemies(), this.deco);
		this.physics.add.collider(this.enemySpawner.getEnemies(), this.enemySpawner.getEnemies());
	  }

     create(): void{
          this.createMap();
		  this.createEasystar();
		this.createSpawner();
          this.createPlayer();

		this.anims.create({
			key: "PlayBoom",
			frames: this.anims.generateFrameNumbers(BOOM_SPRITE_KEY, { start: 0, end: 16 }),
			frameRate: 17,
			repeat: 0
		});

          this.add.image(180, 45, "healthPanel").setDisplaySize(360, 80).setScrollFactor(0).setDepth(1000);
          
          this.healthFill = this.add.image(180, 45, "healthFill").setDisplaySize(285, 30).setScrollFactor(0).setDepth(1001);
          
          this.add.image(180, 140, "scorePanel").setDisplaySize(360, 110).setScrollFactor(0).setDepth(1000);
          this.scoreText = this.add.text(180, 165, "0",{
               fontSize: "32px", color: "#ffffff"
          }).setOrigin(0.5).setScrollFactor(0).setDepth(1001);

          const screenWidth = this.sys.game.canvas.width;

          this.add.image(screenWidth - 180, 65, "wavePanel").setDisplaySize(360, 110).setScrollFactor(0).setDepth(1000);
          this.waveText = this.add.text(screenWidth - 270, 90, "", {
               fontSize: "30px", color: "#ffffff"
          }).setOrigin(0.5).setScrollFactor(0).setDepth(1001);

          this.enemiesText = this.add.text(screenWidth - 90, 90, "", {
               fontSize: "30px", color: "#ffffff"
          }).setOrigin(0.5).setScrollFactor(0).setDepth(1001);

          this.deco.setCollisionByProperty({ collision: true });
          this.physics.add.collider(this.player, this.deco);
          this.registerNewEnemies();
		this.sound.play(MUSIC_KEY, {
			loop: true,
			volume: 0.5
		});

          this.startWave();
          this.updatehud();

          this.input.keyboard!.on("keydown-ESC", () => {
               this.pauseGame();
          });

     }

     private pauseGame(): void {
          this.scene.launch("PauseScene");
          this.scene.pause();
     }

     private beginNextWave(): void {
          // prevent both the enemy cleared condition and timeout condition from triggering twice.
          if (!this.waveInProgress || this.nextWaveScheduled) {
               return;
          }

          // the final wave can only win after all enemies are cleared.
          if (this.currentWave >= this.totalWaves) {
               if (this.enemySpawner.enemiesLeft() === 0) {
                    this.waveInProgress = false;
                    this.waveTimer?.remove(false);
                    this.scene.start("WinScene");
               }
               return;
          }

          this.nextWaveScheduled = true;
          this.waveInProgress = false;

          // cancel the timeout for this wave because the next wave has started.
          this.waveTimer?.remove(false);

          this.currentWave++;
          this.enemiesThisWave += 3;
          this.pointsPerKill = 100;
          this.updatehud();

          console.log(`[WAVE DEBUG] Starting wave ${this.currentWave} in ${this.timeBetweenWaves} ms.`);

          // remaining enemies stay alive this only starts the next wave spawn.
          this.waveTimer = this.time.delayedCall(this.timeBetweenWaves, () => {
               this.startWave();
               this.updatehud();
          });
     }

     private startWave(): void{
          this.waveInProgress = true;
          this.nextWaveScheduled = false;

          // cancel possible old timeout before starting the next wave.
          this.waveTimer?.remove(false);


          this.enemySpawner.startWave(this.enemiesThisWave);

          // only first waves need to expire, the final wave waits for all enemies to be cleared before winning.
          if (this.currentWave < this.totalWaves) {
               this.waveTimer = this.time.delayedCall(this.forceNextWaveTime, () => {
                    if (this.waveInProgress) {
                         console.log(`[WAVE DEBUG] ${this.forceNextWaveTime} ms passed; forcing the next wave.`);
                         this.beginNextWave();
                    }
               });
          }
          console.log(`[WAVE DEBUG] Started wave ${this.currentWave}/${this.totalWaves} with ${this.enemiesThisWave} enemies.`);
     }

     private activateAoeBomb(): void {
          const radius = 250;

          for (const enemy of [...this.enemySpawner.getEnemies()]) {
               const distance = Phaser.Math.Distance.Between(
                    this.player.x,
                    this.player.y,
                    enemy.x,
                    enemy.y
               );

               if (distance <= radius) {
                    enemy.defeat();
                    this.enemySpawner.removeEnemy(enemy);
                    enemy.destroy();
                    this.score += this.pointsPerKill;
               }
			   this.sound.play(BOOM_SOUND_KEY, {
					volume: 0.13
				});
          }

          this.updatehud();
     }

	 placeBarrier(): void{
		var playerGridx = Math.floor(this.player.x / 64);
		var playerGridy = Math.floor(this.player.y / 64);

		var barrier: Barrier = new Barrier(this, playerGridx * 64 + 32, playerGridy * 64 + 32);

		for (let y = 0; y < this.map.height; y++) {
			for (let x = 0; x < this.map.width; x++) {
				if(x == playerGridx && y == playerGridy && this.grid[y][x] != 2){
					this.grid[y][x] = 2;
					this.add.existing(barrier);
					this.physics.add.existing(barrier);
					this.player.removeBarrier();
					this.updatehud();
					this.sound.play(BARRIER_SOUND_KEY, {
						volume: 1.5
					});
				}
			}
		}

		this.easystar.setGrid(this.grid);
	 }

     override update(time: integer): void{
	     this.player.update(time);
		if(this.spawnTime + 250 <= time){
			this.enemySpawner.updateEnemiesPath(this.player);
			this.spawnTime = time;
		}

		this.enemySpawner.moveEnemies();

          if(this.score >= this.pointsThreshold){
               this.lives++;
			   this.sound.play(LIFEUP_SFX, {
					volume: 0.3
				});
               this.pointsThreshold += 5000;
               this.updatehud();
          }

          if (this.waveInProgress && this.enemySpawner.enemiesLeft() === 0) {
               this.beginNextWave();
          }
	}
}